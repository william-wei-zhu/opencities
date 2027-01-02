export declare const chicagoLines: readonly string[];
export type ChicagoSign = {
    role: 'platform';
    name: string;
    lines: readonly string[];
} | {
    role: 'entrance';
    name: string;
    line: string;
} | {
    role: 'overhead';
    line: string;
    left: string;
    right: string;
    reverse?: boolean;
};
export declare const chicagoSignRatios: {
    readonly platform: 8;
    readonly entrance: 3.7;
    readonly overhead: 7;
};
/** Line names and destinations describe this face only, not connecting services. */
export declare function drawChicagoSign(ctx: CanvasRenderingContext2D, sign: ChicagoSign, width: number, height: number): void;
/** Horizontal platform nameplate. Supply the lines at this platform in top-to-bottom order. */
export declare function drawChicagoPlatform(ctx: CanvasRenderingContext2D, name: string, lines: readonly string[], width: number, height: number): void;
