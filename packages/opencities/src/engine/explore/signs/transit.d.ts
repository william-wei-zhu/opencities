import { type Font, type FontOptions } from './fonts.js';
export type TransitSystem = 'nyc' | 'tube' | 'metro' | 'bart' | 'muni' | 'vta' | 'skyline' | 'tokyo-metro' | 'toei' | 'mtr' | 'mrt' | 'mexico-city' | 'sao-paulo' | 'bangkok' | 'stockholm' | 'prague' | 'chicago' | 'washington' | 'seoul' | 'jr-east' | 'la-metro' | 'warsaw' | 'caltrain';
export declare function transitFont(system: TransitSystem, text: string): {
    family: string;
    weight: number;
    fonts: Font[];
};
export declare function loadTransitFonts(system: TransitSystem, text: string, options: FontOptions): Promise<{
    family: string;
    weight: number;
    fonts: Font[];
}>;
