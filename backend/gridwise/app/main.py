from contextlib import asynccontextmanager
from datetime import datetime, timezone
import uuid
from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from gridwise.auth.security import Role, get_current_role
from gridwise.config import settings
from gridwise.directives.engine import compile_constraints
from gridwise.llm.interpreter import interpret_notes
from gridwise.models import (
    GeneratedScenarioResponse,
    GenerateScenarioRequest,
    OptimizeRequest,
    OptimizeResponse,
    PortfolioAnalyticsResponse,
    SavedScenarioDetail,
    SavedScenarioSummary,
)
from gridwise.optimization.solver import OptimizationError, solve_dispatch
from gridwise.security.audit import check_rate_limit, get_recent_events, record_security_event
from gridwise.simulation.generator import compute_financials, generate_random_scenario
from gridwise.storage.db import (
    count_scenarios,
    delete_scenario_run,
    get_portfolio_analytics,
    get_scenario_run,
    init_db,
    list_scenario_runs,
    save_scenario_run,
)
from gridwise.validation.verifier import VerificationError, verify_and_summarize

settings.validate_production_safety()


def _run_pipeline(
    req: OptimizeRequest,
    request_id: str | None = None,
    source: str = "manual",
    weather: str = "custom",
    persist: bool = True,
) -> tuple[OptimizeResponse, SavedScenarioDetail | None]:
    directives = interpret_notes(req.operator_notes, request_id=request_id)
    constraints = compile_constraints(req, directives)

    plan = solve_dispatch(req, constraints, timeout_sec=settings.solver_timeout_sec)
    total_grid, total_cost, peak_grid = verify_and_summarize(req, constraints, plan)
    financials, hourly_financials = compute_financials(req, plan, total_cost)

    active_count = sum(1 for d in directives if d.applies)
    summary = (
        f"Verified 24h schedule for {req.scenario_id}: {total_grid:.1f} kWh grid import, "
        f"{total_cost:,.2f} BDT total cost (saved {financials.total_savings_bdt:,.2f} BDT / "
        f"{financials.savings_pct:.1f}%), {peak_grid:.1f} kWh peak grid, "
        f"with {active_count} active directive(s)."
    )

    resp = OptimizeResponse(
        scenario_id=req.scenario_id,
        directive_interpretation=directives,
        hourly_plan=plan,
        total_grid_kwh=total_grid,
        total_cost_bdt=total_cost,
        peak_grid_kwh=peak_grid,
        plan_summary=summary,
        weather=weather,
        financials=financials,
        hourly_financials=hourly_financials,
    )

    saved: SavedScenarioDetail | None = None
    if persist:
        saved = save_scenario_run(req, resp, source=source, weather=weather)
        resp = saved.result
    return resp, saved


def _seed_initial_scenarios() -> None:
    init_db()
    if count_scenarios() > 0:
        return
    for preset in ("sunny", "partly_cloudy", "heatwave"):
        try:
            weather, req = generate_random_scenario(weather=preset, scale=1.0, include_directives=True)
            _run_pipeline(req, request_id="seed", source="generated", weather=weather, persist=True)
        except Exception:
            # Never block startup if a random seed is infeasible
            continue


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _seed_initial_scenarios()
    yield


app = FastAPI(
    title="GridWise Energy Optimization API",
    version="2.0.0",
    lifespan=lifespan,
)

_is_prod = settings.env.lower() == "production"
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list() if _is_prod else ["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"] if _is_prod else ["*"],
    allow_headers=["Content-Type", "Authorization", "X-API-Key"] if _is_prod else ["*"],
)


@app.middleware("http")
async def security_middleware(request: Request, call_next):
    request_id = str(uuid.uuid4())[:8]
    request.state.request_id = request_id

    content_length = request.headers.get("content-length")
    if content_length and content_length.isdigit() and int(content_length) > settings.max_request_bytes:
        record_security_event("warning", "middleware", "Oversized request blocked", "413_rejected", request_id)
        return JSONResponse(status_code=413, content={"detail": "Request payload too large."})

    client_ip = request.client.host if request.client else "unknown"
    if not check_rate_limit(client_ip, settings.rate_limit_per_min):
        record_security_event("warning", "rate_limiter", f"Rate limit exceeded for {client_ip}", "429_throttled", request_id)
        return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded. Try again shortly."})

    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/optimize-energy", response_model=OptimizeResponse)
def optimize_energy(
    req: OptimizeRequest,
    request: Request,
    role: Role = Depends(get_current_role),
):
    if role not in ("Admin", "Operator"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Operator or Admin role required.")

    request_id = getattr(request.state, "request_id", None)
    try:
        resp, _ = _run_pipeline(req, request_id=request_id, source="manual", weather="custom", persist=True)
        return resp
    except (OptimizationError, VerificationError) as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@app.post("/scenarios/generate", response_model=GeneratedScenarioResponse)
def generate_scenario_endpoint(
    payload: GenerateScenarioRequest = GenerateScenarioRequest(),
    role: Role = Depends(get_current_role),
):
    if role not in ("Admin", "Operator"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Operator or Admin role required.")

    weather, req = generate_random_scenario(
        weather=payload.weather,
        scale=payload.scale,
        include_directives=payload.include_directives,
        scenario_name=payload.scenario_name,
    )
    return GeneratedScenarioResponse(weather=weather, request=req)


@app.post("/scenarios/generate-and-optimize", response_model=SavedScenarioDetail)
def generate_and_optimize_endpoint(
    request: Request,
    payload: GenerateScenarioRequest = GenerateScenarioRequest(),
    role: Role = Depends(get_current_role),
):
    if role not in ("Admin", "Operator"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Operator or Admin role required.")

    request_id = getattr(request.state, "request_id", None)
    last_err: Exception | None = None
    for _ in range(3):
        weather, req = generate_random_scenario(
            weather=payload.weather,
            scale=payload.scale,
            include_directives=payload.include_directives,
            scenario_name=payload.scenario_name,
        )
        try:
            _, saved = _run_pipeline(
                req,
                request_id=request_id,
                source="generated",
                weather=weather,
                persist=True,
            )
            if saved is not None:
                return saved
        except (OptimizationError, VerificationError) as exc:
            last_err = exc
            continue

    raise HTTPException(status_code=422, detail=str(last_err or "Failed to solve generated scenario."))


@app.get("/scenarios", response_model=list[SavedScenarioSummary])
def list_scenarios_endpoint(
    limit: int = 50,
    role: Role = Depends(get_current_role),
):
    if role not in ("Admin", "Operator"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Operator or Admin role required.")
    return list_scenario_runs(limit=min(max(1, limit), 100))


@app.get("/scenarios/{run_id}", response_model=SavedScenarioDetail)
def get_scenario_endpoint(
    run_id: str,
    role: Role = Depends(get_current_role),
):
    if role not in ("Admin", "Operator"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Operator or Admin role required.")
    item = get_scenario_run(run_id)
    if not item:
        raise HTTPException(status_code=404, detail="Saved scenario not found.")
    return item


@app.delete("/scenarios/{run_id}")
def delete_scenario_endpoint(
    run_id: str,
    role: Role = Depends(get_current_role),
):
    if role not in ("Admin", "Operator"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Operator or Admin role required.")
    deleted = delete_scenario_run(run_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Saved scenario not found.")
    return {"deleted": True, "id": run_id}


@app.get("/analytics/summary", response_model=PortfolioAnalyticsResponse)
def analytics_summary_endpoint(
    role: Role = Depends(get_current_role),
):
    if role not in ("Admin", "Operator"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Operator or Admin role required.")
    return get_portfolio_analytics(limit=25)


@app.get("/system/status")
def system_status(role: Role = Depends(get_current_role)):
    if role not in ("Admin", "Operator"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Operator or Admin role required.")
    return {
        "status": "operational",
        "llm_circuit_breaker": "closed",
        "safe_mode": False,
        "auth_enabled": settings.auth_enabled,
        "solver": "HiGHS (SciPy LP)",
        "storage_engine": "SQLite (persistent)",
        "saved_scenarios_count": count_scenarios(),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/security/events")
def security_events(role: Role = Depends(get_current_role)):
    if role != "Admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin role required.")
    return {"events": get_recent_events(100)}
