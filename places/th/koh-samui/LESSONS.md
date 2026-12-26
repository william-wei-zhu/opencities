# Lessons from Koh Samui

- **An island can share its name with its district.** `npm run new -- "Koh Samui, Thailand"` finds the island, which isn't a city or a park, and stops. `npm run new -- "Ko Samui District" --name "Koh Samui" --at ...` finds the district around it, with its population and border.
- **Low landmarks sink to the bottom of the view.** The camera looks 40 m above the ground, which suits towers. On an island of temples 12 to 24 m tall they were cut off at the edge of the screen. `"lookUp": 12` in `view` in `place.json` lowers it for the whole place.
- **A photo can give the heights that nobody published.** For Laem Sor Pagoda, the width of its foot on OpenStreetMap set the scale of a photo taken straight on, and every ledge was measured from that. Say so in the notes, and check it with a second photo.
- **OpenStreetMap can name private homes.** Family houses came in with a name or an address, and a rebuild brings them back. Before a pull request, look through `facts.json` and `about.json` for them, and through links in `street.json` for phone numbers and personal pages.
