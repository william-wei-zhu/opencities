// Bare ground of Sweden from the national laser scan (Lantmäteriet, Markhöjdmodell, CC0), a height every meter.
// The agency's own downloads need an account, so this reads the copy that Mapterhorn shares, as Portugal's does.
import { mapterhornGround } from "./portugal.mjs";

export const SWEDEN = { name: "Lantmäteriet, Markhöjdmodell, through Mapterhorn", license: "CC0", url: "https://www.lantmateriet.se/sv/geodata/vara-produkter/produktlista/markhojdmodell-nedladdning/", used: "Ground heights on land" };
export const swedenGround = (box, say) => mapterhornGround(box, say, "Sweden");
