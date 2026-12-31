# ParkSathi | Team Aragon

Biratnagar parking prototype. Codex generated the implementation and tests from Aragon's idea. Use fictional data only. All payments, rewards, locations and hours are simulated. Original SVG schematic and Lucide icons. No product AI.

## Run locally in PowerShell

Tested on Windows with Node 26.15.1 and Edge. From this folder on a clean copy run

    npm.cmd ci
    npm.cmd run seed
    npm.cmd run lint
    npm.cmd run build
    npm.cmd test
    npm.cmd start

Open http://127.0.0.1:3000 locally. No keys or environment variables needed. Test script sets PARK_TEST=1 and resets test.sqlite on port 32781. Seed creates schema and demo.sqlite if missing. Stop server before npm.cmd run reset to replace demo data. Restart with npm.cmd start. Keep .local.json and databases private. Only read the pins section privately before projecting. Use separate Edge profiles or normal and InPrivate windows. Two normal tabs share a login. Refresh after the other person acts.

## Rehearsal

30 seconds. Open Garden Courtyard as Rider, select Car, 10–12. Reserve and show Rider2 cannot take the same space. State this proves a software rule only.

90 seconds. Start with a clean demo and sign in privately. Presenter 1 asks who has circled a block looking for parking. Show Owner's available hours and explain consent. At 15 seconds presenter 2 selects Motorcycle and reserves Garden Courtyard for 10–12. At 30 seconds Owner opens Bookings, refreshes and enters the rider's entry code. At 45 seconds Rider refreshes and enters the owner's exit code. Owner refreshes to show Rs 32 from a simulated Rs 40 stay. At 60 seconds coder 1 explains the map and list show the same data. Coder 2 explains that the server checks capacity while other writers wait. Close by proposing a pilot with willing hosts measuring search time and refusals.

Three minutes. Add a fictional property via Owner > My spaces, choose a pin, submit, switch to Admin and approve. Refresh Rider. Show a wrong code and recover. Compare pay per stay with pass hours. If internet fails the local app uses no map service. If server stops restart it and refresh. If browsers fail show test.mjs and explain expected results as a walkthrough.

## Skeptical panel

1. Why would people participate? Rewards are a hypothesis. Interview willing property owners before promising supply.
2. What stops two riders taking one spot? The SQLite write transaction rechecks each hour. The race test returned one 200 and one 409.
3. Can an owner approve themselves? The server denied this with 403.
4. Does OTP prove physical presence? It shows code exchange only. No GPS, identity proof or theft protection.
5. What about overstays? Time windows are simulated. Real operations need check-in deadlines, overstay handling and support.
6. Is the monthly plan profitable? Unproven. Ten car hours could cost Rs 480 in rewards on a Rs 180 pass. Reprice or limit credits before any pilot.
7. What happens without internet? Local operation is possible. A disconnected browser cannot confirm a booking.
8. Can this serve all Biratnagar? One database snapshot serializes writes. We have no city-scale load evidence.
9. Does admin approval verify land rights? No. Real launch needs owner consent, site checks and local review.
10. Did you reduce traffic? We tested reservations. Measure time spent searching against usual practice in a pilot.

## Limits and submission

One simulated day, whole hours, manual refresh, fixed rates, no pass renewal or actual payment. Codes are single-use per transition with no timed expiry. Local demo PINs and HTTP only. No real identities or public hosting. Confirm deadline, required links, AI disclosure, pitch duration and final upload receipt. Never upload credentials, databases or browser sessions.