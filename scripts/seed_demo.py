"""Build a self-contained demo home with invented data, to try the API and dashboard.

Every team, result and price in it is synthetic ("Team 00" …). It is also what the
dashboard's end-to-end tests run against. It writes, under OUT:

    configs/   the repository's configs plus the synthetic league
    data/      a SQLite database: three synthetic seasons, results and odds
    rounds/    demo-round-01 (played: confirmed, locked, settled) and
               demo-round-02 (in two days: forecast published, not yet confirmed)
    reports/   empty

Usage:
    python scripts/seed_demo.py /tmp/super6-demo
    SUPER6_HOME=/tmp/super6-demo SUPER6_ADMIN_TOKEN=$(super6 admin-token) super6 serve
"""

from __future__ import annotations

import shutil
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import yaml

from super6.config import project_root
from super6.ingestion.adapters.football_data_couk import fixture_key
from super6.ingestion.canonicalize import TeamRegistry
from super6.models import build_model, load_model_defaults
from super6.prediction.round_spec import RoundSpec, resolve_round
from super6.prediction.service import forecast_round, lock_run, persist_forecast, settle_round
from super6.rules import load_rules
from super6.storage.db import create_schema, make_engine, session_scope
from super6.storage.models import Competition, Fixture, FixtureResult, MarketSnapshot, Team
from super6.storage.repositories import load_history, load_registry
from super6.synthetic import synthetic_history
from super6.timeutil import UK, iso

LEAGUE = "SYN"
NOTE = "Synthetic demo data: invented teams and results, not real fixtures"
FIRST_SATURDAY = datetime(2021, 8, 7, tzinfo=UTC)


def _history(now: datetime) -> Any:
    """Three synthetic seasons, shifted so the last matchday was about a week ago."""
    base, _ = synthetic_history(n_teams=12, seasons=3, seed=11, with_odds=True)
    last = base.matches["kickoff_utc"].max().to_pydatetime()
    weeks = (now - timedelta(days=6) - last) // timedelta(weeks=1)
    shifted, _ = synthetic_history(n_teams=12, seasons=3, seed=11, with_odds=True,
                                   first_saturday=FIRST_SATURDAY + timedelta(weeks=weeks))
    return shifted


def _write_round(rounds: Path, spec: dict[str, Any]) -> RoundSpec:
    (rounds / f"{spec['round_id']}.yaml").write_text(
        f"# {NOTE}.\n" + yaml.safe_dump(spec, sort_keys=False), encoding="utf-8")
    return RoundSpec.model_validate(spec)


def main(out: Path) -> None:
    if out.exists() and any(out.iterdir()):
        raise SystemExit(f"{out} is not empty; choose a new directory")
    repo = project_root()
    for sub in ("data", "rounds", "reports"):
        (out / sub).mkdir(parents=True, exist_ok=True)
    shutil.copytree(repo / "configs", out / "configs")
    leagues_path = out / "configs" / "leagues.yaml"
    leagues = yaml.safe_load(leagues_path.read_text(encoding="utf-8"))
    leagues["competitions"][LEAGUE] = {"name": "Synthetic League", "country": "Nowhere",
                                       "pool": "synthetic", "tier": 1}
    leagues_path.write_text(yaml.safe_dump(leagues, sort_keys=False), encoding="utf-8")

    now = datetime.now(UTC).replace(microsecond=0)
    synthetic = _history(now)
    matches = synthetic.matches
    rules = load_rules(out / "configs" / "competition_rules.yaml")
    defaults = load_model_defaults()
    engine = make_engine(f"sqlite:///{out / 'data' / 'super6.db'}")
    create_schema(engine)

    # --- three seasons of results and odds, stored the way ingestion stores them
    ids: dict[str, str] = {}
    with session_scope(engine) as session:
        session.add(Competition(id=LEAGUE, name="Synthetic League", country="Nowhere",
                                pool="synthetic", tier=1))
        for team in sorted(set(matches["home_team"])):
            session.add(Team(id=team, canonical_name=team.replace("-", " ").title()))
        session.flush()
        for r in matches.itertuples():
            fid = fixture_key(LEAGUE, r.kickoff_utc.tz_convert(UK).date(), r.home_team,
                              r.away_team)
            ids[r.fixture_id] = fid
            session.add(Fixture(id=fid, competition_id=LEAGUE, season=r.season,
                                home_team_id=r.home_team, away_team_id=r.away_team,
                                kickoff_utc=r.kickoff_utc.to_pydatetime(),
                                kickoff_time_known=True, neutral=False, status="FINISHED",
                                source="demo"))
            session.add(FixtureResult(
                fixture_id=fid, source="demo", home_goals=int(r.home_goals),
                away_goals=int(r.away_goals),
                result_available_at=r.result_available_at.to_pydatetime()))
        for o in synthetic.odds.itertuples():
            session.add(MarketSnapshot(
                fixture_id=ids[o.fixture_id], source="demo", odds_type=o.odds_type,
                bookmaker="synthetic", available_at=o.available_at.to_pydatetime(),
                availability_basis="observed", home=o.home, draw=o.draw, away=o.away,
                over25=None if o.over25 != o.over25 else o.over25,
                under25=None if o.under25 != o.under25 else o.under25))

    # --- round 1: the last matchday, forecast before it, locked, then settled
    played = matches.loc[matches["kickoff_utc"] == matches["kickoff_utc"].max()]
    kickoff = played["kickoff_utc"].iloc[0].to_pydatetime()
    first = _write_round(out / "rounds", {
        "round_id": "demo-round-01", "illustrative": False, "confirmed": True,
        "confirmed_at": iso(kickoff - timedelta(hours=20)), "confirmed_source": NOTE,
        "source_note": NOTE, "deadline_utc": iso(kickoff), "rules_version": rules.rules_version,
        "fixtures": [{"home": r.home_team, "away": r.away_team, "competition": LEAGUE,
                      "kickoff_utc": iso(r.kickoff_utc)} for r in played.itertuples()]})

    # --- round 2: six new fixtures in two days, with odds for four of them
    local = (now + timedelta(days=2)).astimezone(UK)
    next_kickoff = datetime(local.year, local.month, local.day, 15, tzinfo=UK).astimezone(UTC)
    teams = sorted(set(matches["home_team"]))
    pairs = [(teams[i], teams[11 - i]) for i in range(6)]
    with session_scope(engine) as session:
        for i, (home, away) in enumerate(pairs):
            fid = fixture_key(LEAGUE, next_kickoff.astimezone(UK).date(), home, away)
            session.add(Fixture(id=fid, competition_id=LEAGUE, season="demo",
                                home_team_id=home, away_team_id=away, kickoff_utc=next_kickoff,
                                kickoff_time_known=True, neutral=False, status="SCHEDULED",
                                source="demo"))
            session.flush()
            if i < 4:
                session.add(MarketSnapshot(
                    fixture_id=fid, source="demo", odds_type="prematch", bookmaker="synthetic",
                    available_at=now - timedelta(hours=2), availability_basis="observed",
                    home=1.7 + 0.35 * i, draw=3.6, away=5.2 - 0.6 * i, over25=1.9,
                    under25=1.95))
    second = _write_round(out / "rounds", {
        "round_id": "demo-round-02", "illustrative": False, "confirmed": False,
        "source_note": NOTE, "deadline_utc": iso(next_kickoff),
        "rules_version": rules.rules_version,
        "fixtures": [{"home": h, "away": a, "competition": LEAGUE,
                      "kickoff_utc": iso(next_kickoff)} for h, a in pairs]})

    with session_scope(engine) as session:
        history = load_history(session)
        registry = load_registry(session, TeamRegistry.from_config())
        golden_goal = defaults.get("golden_goal")

        resolved = resolve_round(first, registry, rules, {LEAGUE})
        cutoff = kickoff - timedelta(hours=3)
        forecast = forecast_round(history, resolved, cutoff, build_model(
            defaults["default_model"], defaults=defaults), rules, golden_goal)
        forecast.generated_at = cutoff  # as if it had been made before the matches
        run = persist_forecast(session, resolved, forecast, publish=True)
        lock_run(session, run.id, now=cutoff + timedelta(hours=2))
        settle_round(session, first.round_id, rules, golden_goal_minute=9)

        resolved = resolve_round(second, registry, rules, {LEAGUE})
        persist_forecast(session, resolved, forecast_round(
            history, resolved, now, build_model(defaults["default_model"], defaults=defaults),
            rules, golden_goal), publish=True)
    print(f"demo home written to {out}\n"
          f"  SUPER6_HOME={out} SUPER6_ADMIN_TOKEN=$(super6 admin-token) super6 serve")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(Path(sys.argv[1]).resolve())
