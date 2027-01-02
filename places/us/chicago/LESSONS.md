# What we learned in Chicago

- **The laser scan works without `npm run measure`.** This map was never measured, so `npm run houses` counts each house's height from the ground that the scan saw beside it. It left out 4,006 outlines where the scan saw no house.
- **Check the Red Line exits under the Cermak-Chinatown canopy.** OpenStreetMap marks the shelter as `building=yes`. The plain block pushed passengers off the island. The roof and posts in `buildings/w1427227688.json` leave both boarding edges clear. If the tracks change height, move the posts' bases with the platform.
- **Check the landing, not just the platform edge.** At 35th-Bronzeville-IIT the rear door of the fifth northbound Green Line car lines up with the platform, but a station building blocks the step out. The front door of the same car is clear.
