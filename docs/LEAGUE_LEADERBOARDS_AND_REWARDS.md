# League leaderboards and prizes

- The server engine selects 11 active players per team and writes one appearance row for each of the 22 players on the pitch. The current default selection uses shirt numbers 1–11 when available, falling back to the 11 highest-rated eligible players.
- Goal and assist totals are derived from the server event payload (player_id and assist_player_id), not from client-side score events.
- league_player_season_totals exposes only player name, club name, appearances, goals and assists; it is a narrow read-only public table. Raw per-match rows and the payout ledger are Support-only.
- The competition hub renders separate top-scorer and assist tables for the selected league season.
- The Support-only league editor stores eight prize values per division: champion, runner-up, top scorer and top assister, each in coins and diamonds.
- A live cron-secret Edge Function test completed an AI-vs-AI fixture, wrote 44 player appearances and goal/assist totals, and persisted the multiline Persian report. Temporary teams and fixtures were deleted afterward.
- A payout regression test verified champion, runner-up, top-scorer and top-assist credits, ledger rows and wallet transactions; test wallet changes were reversed.
- At finalization, the server creates an idempotent payout record and credits the human club owner's wallet. AI-owned clubs are excluded from wallet payouts. Tied top scorers/assisters each receive the full configured award.
- The 3D match view now replays server-authored goals, assists, cards, passes, shots, saves and tackles using player shirt numbers. The server engine is version 1.1. Each event also carries a server-generated position snapshot for all 22 players and the ball; the 3D replay moves the full squad to those event snapshots. This is an authoritative post-result event replay with 22-player snapshots, not yet a continuous live server-driven positional simulation.

## Motion capture assets

The 21 UE5 Manny FBX files in the supplied archive have been validated locally. They are still not committed to assets/3d/mocap/source/UE5/; READY.json remains at clip_count: 0 so the client will not claim the pack is installed. The importer script and retargeting pipeline are present, but live playback on the 22 player rigs remains pending the binary transfer and browser verification.
