SWIFTTRACK — ONE DASHBOARD LIVE GPS

FILES
- index.html: the one-page dashboard (customer tracking + rider GPS)
- style.css: responsive visual design and animations
- app.js: map, GPS sharing and live updates
- server.js: Express + Socket.IO server
- package.json: project dependencies

RUN LOCALLY
1. Open this folder in VS Code.
2. Open a terminal in this folder.
3. Run: npm.cmd install
4. Run: npm.cmd start
5. Open: http://localhost:3000

ONE-BROWSER TEST
1. On the dashboard, scroll to Rider Tools.
2. Click Start GPS sharing and allow location permission.
3. A tracking code will appear. It is also entered into the tracking field automatically.
4. The map on the same dashboard should show the device's current location.
5. Copy the code if you want another person/device to track the rider.
6. Click Stop sharing when finished.

IMPORTANT
- The rider must explicitly allow location access and keep sharing active.
- GPS works on localhost for testing and requires HTTPS on a deployed website.
- For two different devices, deploy the server to an HTTPS host; localhost is only this computer.
- The map uses OpenStreetMap tiles and needs an internet connection.
- This is a learning/demo project. The code is a bearer credential and server memory resets on restart.
  Before real public use, add authentication, delivery ownership checks, rate limits, HTTPS hosting,
  persistence/expiry, and secure access controls. Do not use it to track anyone without their knowledge.
