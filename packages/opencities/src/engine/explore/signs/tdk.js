function record(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function text(value, field) {
    if (typeof value !== 'string' || !value.trim())
        throw new TypeError(`Expected nonempty ${field}`);
    return value.trim();
}
function color(value) {
    const hex = text(value, 'color');
    if (!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(hex)) {
        throw new RangeError('Expected a #RGB or #RRGGBB color');
    }
    return hex.length === 4 ? hex.replace(/[\da-f]/gi, '$&$&') : hex;
}
/** Project an explicit Transit Design Kit nameplate onto a horizontal platform board. */
export function stationBoardFromTDK(spec) {
    if (!record(spec) || (spec.layout !== undefined &&
        (!record(spec.layout) || (spec.layout.type ?? 'station_nameplate') !== 'station_nameplate')) ||
        !record(spec.style) || !record(spec.station)) {
        throw new TypeError('Expected a station_nameplate with style and station');
    }
    const { style, station, meta } = spec;
    const sign = { name: text(station.name, 'station.name') };
    const lines = station.lines === undefined ? [] : station.lines;
    if (!Array.isArray(lines))
        throw new TypeError('Expected station.lines array');
    switch (style.preset) {
        case 'nyc_vignelli': {
            const service = record(meta) ? meta.service : undefined;
            if (service !== undefined && service !== 'local' && service !== 'express') {
                throw new RangeError('Expected local or express service');
            }
            if (service === 'express' && lines.length !== 1) {
                throw new RangeError('Express metadata requires exactly one NYC route');
            }
            const colors = new Map();
            sign.lines = lines.map(line => {
                if (!record(line))
                    throw new TypeError('Expected NYC line object');
                const symbol = text(line.symbol, 'line.symbol');
                if (service === 'express' && !/^[67F]$/.test(symbol)) {
                    throw new RangeError(`Unsupported express symbol: ${symbol}`);
                }
                const route = service === 'express' ? symbol + 'X' : symbol;
                if (line.color !== undefined)
                    colors.set(route, color(line.color));
                return route;
            });
            if (colors.size)
                sign.routeColors = Object.fromEntries(colors);
            return { system: 'nyc', sign };
        }
        case 'chicago_cta':
            sign.lines = lines.map(line => text(line, 'Chicago line'));
            return { system: 'chicago', sign };
        case 'hk_mtr':
            if (station.name_en)
                sign.name2 = text(station.name_en, 'station.name_en');
            if (style.band_color !== undefined)
                sign.background = color(style.band_color);
            return { system: 'mtr', sign };
        case 'jr_east':
        case 'tokyo_metro':
            if (station.name_en)
                sign.name2 = text(station.name_en, 'station.name_en');
            if (station.kana)
                sign.name3 = text(station.kana, 'station.kana');
            if (station.code)
                sign.code = text(station.code, 'station.code');
            if (style.line_color !== undefined)
                sign.lineColor = color(style.line_color);
            return { system: style.preset === 'jr_east' ? 'jr-east' : 'tokyo-metro', sign };
        case 'paris_metro':
            sign.plaque = true;
            if (station.subtitle !== undefined) {
                if (typeof station.subtitle !== 'string')
                    throw new TypeError('Expected string station.subtitle');
                if (station.subtitle.trim())
                    sign.name2 = station.subtitle.trim();
            }
            return { system: 'metro', sign };
        case 'tfl_roundel':
            return { system: 'tube', sign };
        default:
            throw new RangeError(`Unsupported nameplate preset: ${style.preset}`);
    }
}
