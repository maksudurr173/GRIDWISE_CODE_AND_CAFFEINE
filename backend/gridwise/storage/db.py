import json
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from gridwise.models import (
    OptimizeRequest,
    OptimizeResponse,
    PortfolioAnalyticsResponse,
    SavedScenarioDetail,
    SavedScenarioSummary,
)

DB_PATH = Path(__file__).resolve().parents[2] / "data" / "gridwise.db"


def _get_conn() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS saved_scenarios (
                id TEXT PRIMARY KEY,
                scenario_id TEXT NOT NULL,
                created_at TEXT NOT NULL,
                source TEXT NOT NULL,
                weather TEXT NOT NULL,
                total_grid_kwh REAL NOT NULL,
                total_cost_bdt REAL NOT NULL,
                baseline_cost_bdt REAL NOT NULL,
                total_savings_bdt REAL NOT NULL,
                savings_pct REAL NOT NULL,
                peak_grid_kwh REAL NOT NULL,
                total_solar_used_kwh REAL NOT NULL,
                total_demand_kwh REAL NOT NULL,
                solar_share_pct REAL NOT NULL,
                co2_saved_kg REAL NOT NULL,
                input_json TEXT NOT NULL,
                result_json TEXT NOT NULL
            )
            """
        )
        conn.commit()


def count_scenarios() -> int:
    init_db()
    with _get_conn() as conn:
        row = conn.execute("SELECT COUNT(*) AS cnt FROM saved_scenarios").fetchone()
        return int(row["cnt"]) if row else 0


def save_scenario_run(
    req: OptimizeRequest,
    res: OptimizeResponse,
    source: str = "manual",
    weather: str = "custom",
) -> SavedScenarioDetail:
    init_db()
    run_id = res.run_id or f"run-{uuid.uuid4().hex[:10]}"
    created_at = datetime.now(timezone.utc).isoformat()
    fin = res.financials

    baseline_cost = fin.baseline_cost_bdt if fin else res.total_cost_bdt
    total_savings = fin.total_savings_bdt if fin else 0.0
    savings_pct = fin.savings_pct if fin else 0.0
    total_solar_used = (
        fin.total_solar_used_kwh
        if fin
        else round(sum(p.solar_used_kwh for p in res.hourly_plan), 2)
    )
    total_demand = fin.total_demand_kwh if fin else round(sum(req.demand), 2)
    solar_share = fin.solar_share_pct if fin else 0.0
    co2_saved = fin.co2_saved_kg if fin else 0.0

    stored_res = res.model_copy(update={"run_id": run_id, "weather": weather})

    with _get_conn() as conn:
        conn.execute(
            """
            INSERT INTO saved_scenarios (
                id, scenario_id, created_at, source, weather,
                total_grid_kwh, total_cost_bdt, baseline_cost_bdt,
                total_savings_bdt, savings_pct, peak_grid_kwh,
                total_solar_used_kwh, total_demand_kwh, solar_share_pct,
                co2_saved_kg, input_json, result_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                run_id,
                req.scenario_id,
                created_at,
                source,
                weather,
                res.total_grid_kwh,
                res.total_cost_bdt,
                baseline_cost,
                total_savings,
                savings_pct,
                res.peak_grid_kwh,
                total_solar_used,
                total_demand,
                solar_share,
                co2_saved,
                req.model_dump_json(),
                stored_res.model_dump_json(),
            ),
        )
        conn.commit()

    return SavedScenarioDetail(
        id=run_id,
        scenario_id=req.scenario_id,
        created_at=created_at,
        source=source,
        weather=weather,
        total_grid_kwh=res.total_grid_kwh,
        total_cost_bdt=res.total_cost_bdt,
        baseline_cost_bdt=baseline_cost,
        total_savings_bdt=total_savings,
        savings_pct=savings_pct,
        peak_grid_kwh=res.peak_grid_kwh,
        total_solar_used_kwh=total_solar_used,
        total_demand_kwh=total_demand,
        solar_share_pct=solar_share,
        co2_saved_kg=co2_saved,
        input=req,
        result=stored_res,
    )


def _row_to_summary(row: sqlite3.Row) -> SavedScenarioSummary:
    return SavedScenarioSummary(
        id=row["id"],
        scenario_id=row["scenario_id"],
        created_at=row["created_at"],
        source=row["source"],
        weather=row["weather"],
        total_grid_kwh=row["total_grid_kwh"],
        total_cost_bdt=row["total_cost_bdt"],
        baseline_cost_bdt=row["baseline_cost_bdt"],
        total_savings_bdt=row["total_savings_bdt"],
        savings_pct=row["savings_pct"],
        peak_grid_kwh=row["peak_grid_kwh"],
        total_solar_used_kwh=row["total_solar_used_kwh"],
        total_demand_kwh=row["total_demand_kwh"],
        solar_share_pct=row["solar_share_pct"],
        co2_saved_kg=row["co2_saved_kg"],
    )


def list_scenario_runs(limit: int = 50) -> list[SavedScenarioSummary]:
    init_db()
    with _get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM saved_scenarios ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [_row_to_summary(r) for r in rows]


def get_scenario_run(run_id: str) -> SavedScenarioDetail | None:
    init_db()
    with _get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM saved_scenarios WHERE id = ?",
            (run_id,),
        ).fetchone()
    if not row:
        return None
    summary = _row_to_summary(row)
    req = OptimizeRequest.model_validate(json.loads(row["input_json"]))
    res = OptimizeResponse.model_validate(json.loads(row["result_json"]))
    return SavedScenarioDetail(**summary.model_dump(), input=req, result=res)


def delete_scenario_run(run_id: str) -> bool:
    init_db()
    with _get_conn() as conn:
        cur = conn.execute("DELETE FROM saved_scenarios WHERE id = ?", (run_id,))
        conn.commit()
        return cur.rowcount > 0


def get_portfolio_analytics(limit: int = 25) -> PortfolioAnalyticsResponse:
    runs = list_scenario_runs(limit=limit)
    n = len(runs)
    if n == 0:
        return PortfolioAnalyticsResponse(
            total_runs=0,
            total_savings_bdt=0.0,
            avg_cost_bdt=0.0,
            avg_savings_pct=0.0,
            avg_solar_share_pct=0.0,
            total_co2_saved_kg=0.0,
            best_scenario_id=None,
            scenarios=[],
        )

    best = max(runs, key=lambda r: r.total_savings_bdt)
    return PortfolioAnalyticsResponse(
        total_runs=n,
        total_savings_bdt=round(sum(r.total_savings_bdt for r in runs), 2),
        avg_cost_bdt=round(sum(r.total_cost_bdt for r in runs) / n, 2),
        avg_savings_pct=round(sum(r.savings_pct for r in runs) / n, 2),
        avg_solar_share_pct=round(sum(r.solar_share_pct for r in runs) / n, 1),
        total_co2_saved_kg=round(sum(r.co2_saved_kg for r in runs), 2),
        best_scenario_id=best.scenario_id,
        scenarios=runs,
    )
