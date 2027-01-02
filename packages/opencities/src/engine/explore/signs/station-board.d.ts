import type { Font } from './fonts.js';
import { type TransitSystem } from './transit.js';
export type StationBoard = {
    name: string;
    /** English or a local descriptor. */
    name2?: string;
    /** Paris framed platform plaque; name2 is the optional landmark band. */
    plaque?: boolean;
    /** Kana for Japanese operators, or a further supplied script. */
    name3?: string;
    /** Station code, including the operator's leading zeroes. */
    code?: string;
    /** Platform line color, #RRGGBB. */
    lineColor?: string;
    /** Optional MTR panel field, not the line stripe. */
    background?: string;
    /** NYC colors keyed by the displayed service (including the express suffix). */
    routeColors?: Readonly<Record<string, string>>;
    /** Chicago line names, NYC symbols (6X, 7X and FX for diamonds) or MTR labels, in platform display order. */
    lines?: readonly string[];
};
/** Suggested width / height of a horizontal name panel, not mounting dimensions. */
export declare function stationBoardRatio(system: TransitSystem, sign?: StationBoard): number;
/** Files for the actual display case and scripts, without loading or measuring. */
export declare function stationBoardFonts(system: TransitSystem, sign: StationBoard): Font[];
/** Draw synchronously with available faces. Repaint after loading stationBoardFonts. */
export declare function drawStationBoard(ctx: CanvasRenderingContext2D, system: TransitSystem, sign: StationBoard, width: number, height: number): void;
