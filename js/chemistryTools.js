// --- START OF FILE js/chemistryTools.js ---
// «Химический справочник» для уроков химии (ОГЭ / ЕГЭ) и совместной работы по WebRTC:
// 1) Таблица Менделеева (118 эл., p+/n0/e-, степени окисления, ЭО по Полингу, оксиды, конфигурация, слои)
// 2) Калькулятор молярной массы M (г/моль), массовых долей ω (%) и n = m/M (со скобками и кристаллогидратами)
// 3) Таблица растворимости (Р / М / Н / —) с выводом на доску как интерактивных виджетов.

import { cloneLayersForAction, createTextImage } from './utils.js?v=1.4.19';
import { getBoundingBox } from './geometry.js?v=1.4.19';

// [Z, symbol, nameRu, exactMass, group(1..18, 0=La/Ac), period(1..7), category]
const RAW_ELEMENTS = [
    [1,'H','Водород',1.008,1,1,'nonmetal'], [2,'He','Гелий',4.003,18,1,'noble'],
    [3,'Li','Литий',6.941,1,2,'alkali'], [4,'Be','Бериллий',9.012,2,2,'alkearth'],
    [5,'B','Бор',10.81,13,2,'metalloid'], [6,'C','Углерод',12.011,14,2,'nonmetal'],
    [7,'N','Азот',14.007,15,2,'nonmetal'], [8,'O','Кислород',15.999,16,2,'nonmetal'],
    [9,'F','Фтор',18.998,17,2,'halogen'], [10,'Ne','Неон',20.18,18,2,'noble'],
    [11,'Na','Натрий',22.99,1,3,'alkali'], [12,'Mg','Магний',24.305,2,3,'alkearth'],
    [13,'Al','Алюминий',26.982,13,3,'post'], [14,'Si','Кремний',28.085,14,3,'metalloid'],
    [15,'P','Фосфор',30.974,15,3,'nonmetal'], [16,'S','Сера',32.06,16,3,'nonmetal'],
    [17,'Cl','Хлор',35.45,17,3,'halogen'], [18,'Ar','Аргон',39.948,18,3,'noble'],
    [19,'K','Калий',39.098,1,4,'alkali'], [20,'Ca','Кальций',40.078,2,4,'alkearth'],
    [21,'Sc','Скандий',44.956,3,4,'trans'], [22,'Ti','Титан',47.867,4,4,'trans'],
    [23,'V','Ванадий',50.942,5,4,'trans'], [24,'Cr','Хром',51.996,6,4,'trans'],
    [25,'Mn','Марганец',54.938,7,4,'trans'], [26,'Fe','Железо',55.845,8,4,'trans'],
    [27,'Co','Кобальт',58.933,9,4,'trans'], [28,'Ni','Никель',58.693,10,4,'trans'],
    [29,'Cu','Медь',63.546,11,4,'trans'], [30,'Zn','Цинк',65.38,12,4,'trans'],
    [31,'Ga','Галлий',69.723,13,4,'post'], [32,'Ge','Германий',72.63,14,4,'metalloid'],
    [33,'As','Мышьяк',74.922,15,4,'metalloid'], [34,'Se','Селен',78.971,16,4,'nonmetal'],
    [35,'Br','Бром',79.904,17,4,'halogen'], [36,'Kr','Криптон',83.798,18,4,'noble'],
    [37,'Rb','Рубидий',85.468,1,5,'alkali'], [38,'Sr','Стронций',87.62,2,5,'alkearth'],
    [39,'Y','Иттрий',88.906,3,5,'trans'], [40,'Zr','Цирконий',91.224,4,5,'trans'],
    [41,'Nb','Ниобий',92.906,5,5,'trans'], [42,'Mo','Молибден',95.95,6,5,'trans'],
    [43,'Tc','Технеций',98,7,5,'trans'], [44,'Ru','Рутений',101.07,8,5,'trans'],
    [45,'Rh','Родий',102.91,9,5,'trans'], [46,'Pd','Палладий',106.42,10,5,'trans'],
    [47,'Ag','Серебро',107.87,11,5,'trans'], [48,'Cd','Кадмий',112.41,12,5,'trans'],
    [49,'In','Индий',114.82,13,5,'post'], [50,'Sn','Олово',118.71,14,5,'post'],
    [51,'Sb','Сурьма',121.76,15,5,'metalloid'], [52,'Te','Теллур',127.6,16,5,'metalloid'],
    [53,'I','Иод',126.9,17,5,'halogen'], [54,'Xe','Ксенон',131.29,18,5,'noble'],
    [55,'Cs','Цезий',132.91,1,6,'alkali'], [56,'Ba','Барий',137.33,2,6,'alkearth'],
    [57,'La','Лантан',138.91,3,6,'lanth'], [58,'Ce','Церий',140.12,0,6,'lanth'],
    [59,'Pr','Празеодим',140.91,0,6,'lanth'], [60,'Nd','Неодим',144.24,0,6,'lanth'],
    [61,'Pm','Прометий',145,0,6,'lanth'], [62,'Sm','Самарий',150.36,0,6,'lanth'],
    [63,'Eu','Европий',151.96,0,6,'lanth'], [64,'Gd','Гадолиний',157.25,0,6,'lanth'],
    [65,'Tb','Тербий',158.93,0,6,'lanth'], [66,'Dy','Диспрозий',162.5,0,6,'lanth'],
    [67,'Ho','Гольмий',164.93,0,6,'lanth'], [68,'Er','Эрбий',167.26,0,6,'lanth'],
    [69,'Tm','Тулий',168.93,0,6,'lanth'], [70,'Yb','Иттербий',173.05,0,6,'lanth'],
    [71,'Lu','Лютеций',174.97,0,6,'lanth'],
    [72,'Hf','Гафний',178.49,4,6,'trans'], [73,'Ta','Тантал',180.95,5,6,'trans'],
    [74,'W','Вольфрам',183.84,6,6,'trans'], [75,'Re','Рений',186.21,7,6,'trans'],
    [76,'Os','Осмий',190.23,8,6,'trans'], [77,'Ir','Иридий',192.22,9,6,'trans'],
    [78,'Pt','Платина',195.08,10,6,'trans'], [79,'Au','Золото',196.97,11,6,'trans'],
    [80,'Hg','Ртуть',200.59,12,6,'trans'], [81,'Tl','Таллий',204.38,13,6,'post'],
    [82,'Pb','Свинец',207.2,14,6,'post'], [83,'Bi','Висмут',208.98,15,6,'post'],
    [84,'Po','Полоний',209,16,6,'post'], [85,'At','Астат',210,17,6,'halogen'],
    [86,'Rn','Радон',222,18,6,'noble'],
    [87,'Fr','Франций',223,1,7,'alkali'], [88,'Ra','Радий',226,2,7,'alkearth'],
    [89,'Ac','Актиний',227,3,7,'act'], [90,'Th','Торий',232.04,0,7,'act'],
    [91,'Pa','Протактиний',231.04,0,7,'act'], [92,'U','Уран',238.03,0,7,'act'],
    [93,'Np','Нептуний',237,0,7,'act'], [94,'Pu','Плутоний',244,0,7,'act'],
    [95,'Am','Америций',243,0,7,'act'], [96,'Cm','Кюрий',247,0,7,'act'],
    [97,'Bk','Берклий',247,0,7,'act'], [98,'Cf','Калифорний',251,0,7,'act'],
    [99,'Es','Эйнштейний',252,0,7,'act'], [100,'Fm','Фермий',257,0,7,'act'],
    [101,'Md','Менделевий',258,0,7,'act'], [102,'No','Нобелий',259,0,7,'act'],
    [103,'Lr','Лоуренсий',266,0,7,'act'],
    [104,'Rf','Резерфордий',267,4,7,'trans'], [105,'Db','Дубний',268,5,7,'trans'],
    [106,'Sg','Сиборгий',269,6,7,'trans'], [107,'Bh','Борий',270,7,7,'trans'],
    [108,'Hs','Хассий',277,8,7,'trans'], [109,'Mt','Мейтнерий',278,9,7,'trans'],
    [110,'Ds','Дармштадтий',281,10,7,'trans'], [111,'Rg','Рентгений',282,11,7,'trans'],
    [112,'Cn','Коперниций',285,12,7,'trans'], [113,'Nh','Нихоний',286,13,7,'post'],
    [114,'Fl','Флеровий',289,14,7,'post'], [115,'Mc','Московий',290,15,7,'post'],
    [116,'Lv','Ливерморий',293,16,7,'post'], [117,'Ts','Теннессин',294,17,7,'halogen'],
    [118,'Og','Оганесон',294,18,7,'noble'],
];

export const ELEMENTS = RAW_ELEMENTS.map(([z, sym, name, mass, group, period, cat]) => ({
    z, sym, name, mass,
    egeMass: sym === 'Cl' ? 35.5 : Math.round(mass),
    group, period, cat,
}));

export const ELEMENT_BY_SYM = Object.fromEntries(ELEMENTS.map(e => [e.sym, e]));

export const CAT_LABELS = {
    alkali: 'Щелочной металл',
    alkearth: 'Щелочноземельный металл',
    trans: 'Переходный металл (d)',
    post: 'Постпереходный металл',
    metalloid: 'Полуметалл',
    nonmetal: 'Неметалл',
    halogen: 'Галоген',
    noble: 'Благородный газ',
    lanth: 'Лантаноид (f)',
    act: 'Актиноид (f)',
};

const LATIN_NAMES = {
    H: 'Hydrogenium', He: 'Helium', Li: 'Lithium', Be: 'Beryllium', B: 'Borum', C: 'Carboneum',
    N: 'Nitrogenium', O: 'Oxygenium', F: 'Fluorum', Ne: 'Neon', Na: 'Natrium', Mg: 'Magnesium',
    Al: 'Aluminium', Si: 'Silicium', P: 'Phosphorus', S: 'Sulfur', Cl: 'Chlorum', Ar: 'Argon',
    K: 'Kalium', Ca: 'Calcium', Ti: 'Titanium', Cr: 'Chromium', Mn: 'Manganum', Fe: 'Ferrum',
    Co: 'Cobaltum', Ni: 'Niccolum', Cu: 'Cuprum', Zn: 'Zincum', Br: 'Bromum', Kr: 'Krypton',
    Rb: 'Rubidium', Sr: 'Strontium', Ag: 'Argentum', Sn: 'Stannum', Sb: 'Stibium', I: 'Iodum',
    Xe: 'Xenon', Cs: 'Caesium', Ba: 'Barium', W: 'Wolframium', Pt: 'Platinum', Au: 'Aurum',
    Hg: 'Hydrargyrum', Pb: 'Plumbum', Bi: 'Bismuthum', Ra: 'Radium', U: 'Uranium',
};

const PAULING_EN = {
    H:2.20, Li:0.98, Be:1.57, B:2.04, C:2.55, N:3.04, O:3.44, F:3.98,
    Na:0.93, Mg:1.31, Al:1.61, Si:1.90, P:2.19, S:2.58, Cl:3.16,
    K:0.82, Ca:1.00, Sc:1.36, Ti:1.54, V:1.63, Cr:1.66, Mn:1.55, Fe:1.83, Co:1.88, Ni:1.91, Cu:1.90, Zn:1.65,
    Ga:1.81, Ge:2.01, As:2.18, Se:2.55, Br:2.96, Kr:3.00,
    Rb:0.82, Sr:0.95, Y:1.22, Zr:1.33, Nb:1.60, Mo:2.16, Tc:1.90, Ru:2.20, Rh:2.28, Pd:2.20, Ag:1.93, Cd:1.69,
    In:1.78, Sn:1.96, Sb:2.05, Te:2.10, I:2.66, Xe:2.60,
    Cs:0.79, Ba:0.89, La:1.10, Hf:1.30, Ta:1.50, W:2.36, Re:1.90, Os:2.20, Ir:2.20, Pt:2.28, Au:2.54, Hg:2.00,
    Tl:1.62, Pb:2.33, Bi:2.02, Po:2.00, At:2.20, Fr:0.70, Ra:0.90, U:1.38,
};

const OXIDATION_STATES = {
    H: '−1, +1', He: '0', Li: '+1', Be: '+2', B: '+3', C: '−4, +2, +4',
    N: '−3, +1, +2, +3, +4, +5', O: '−2 (−1, +2)', F: '−1', Ne: '0',
    Na: '+1', Mg: '+2', Al: '+3', Si: '−4, +2, +4', P: '−3, +3, +5', S: '−2, +4, +6',
    Cl: '−1, +1, +3, +5, +7', Ar: '0', K: '+1', Ca: '+2', Sc: '+3', Ti: '+2, +3, +4',
    V: '+2, +3, +4, +5', Cr: '+2, +3, +6', Mn: '+2, +4, +6, +7', Fe: '+2, +3 (+6)',
    Co: '+2, +3', Ni: '+2, +3', Cu: '+1, +2', Zn: '+2', Ga: '+3', Ge: '+2, +4',
    As: '−3, +3, +5', Se: '−2, +4, +6', Br: '−1, +1, +3, +5', Kr: '0 (+2)',
    Rb: '+1', Sr: '+2', Ag: '+1', Cd: '+2', Sn: '+2, +4', Sb: '−3, +3, +5',
    I: '−1, +1, +5, +7', Xe: '0 (+2, +4, +6)', Cs: '+1', Ba: '+2', W: '+4, +6',
    Pt: '+2, +4', Au: '+1, +3', Hg: '+1, +2', Pb: '+2, +4', Bi: '+3, +5', U: '+4, +6',
};

const AMPHOTERIC_SYMS = new Set(['Be', 'Al', 'Zn', 'Ga', 'Ge', 'Sn', 'Pb', 'Cr', 'Fe', 'Mn', 'Sb', 'As']);

export function getRomanGroup(group) {
    const map = {
        1: 'IA', 2: 'IIA', 3: 'IIIB', 4: 'IVB', 5: 'VB', 6: 'VIB', 7: 'VIIB',
        8: 'VIIIB', 9: 'VIIIB', 10: 'VIIIB', 11: 'IB', 12: 'IIB',
        13: 'IIIA', 14: 'IVA', 15: 'VA', 16: 'VIA', 17: 'VIIA', 18: 'VIIIA',
    };
    return map[group] || 'f-блок';
}

export function getElementDetails(el) {
    if (!el) return null;
    const protons = el.z;
    const electrons = el.z;
    const neutrons = Math.max(0, Math.round(el.mass) - el.z);
    const shells = getElectronShells(el.z);
    const config = getElectronConfig(el.z);
    const en = PAULING_EN[el.sym] ?? null;
    const latin = LATIN_NAMES[el.sym] || '';
    const romanGroup = getRomanGroup(el.group);

    let ox = OXIDATION_STATES[el.sym];
    if (!ox) {
        if (el.cat === 'alkali') ox = '+1';
        else if (el.cat === 'alkearth') ox = '+2';
        else if (el.cat === 'noble') ox = '0';
        else if (el.cat === 'halogen') ox = '−1, +1, +5, +7';
        else if (el.cat === 'lanth' || el.cat === 'act') ox = '+3';
        else ox = '+2, +3';
    }

    let oxideType = 'Кислотный';
    if (el.cat === 'noble') oxideType = 'Инертный газ';
    else if (el.sym === 'H') oxideType = 'Вода (H₂O)';
    else if (AMPHOTERIC_SYMS.has(el.sym)) oxideType = (el.sym === 'Cr' || el.sym === 'Mn') ? 'Осн. / амф. / кисл.' : 'Амфотерный';
    else if (el.cat === 'alkali' || el.cat === 'alkearth' || el.cat === 'lanth' || el.cat === 'act' || el.cat === 'trans' || el.cat === 'post') oxideType = 'Основный';
    else if (el.cat === 'metalloid') oxideType = 'Кислотный / амф.';

    return {
        protons, electrons, neutrons,
        shells, config, en, latin, romanGroup,
        oxidation: ox,
        oxideType,
        valence: shells[shells.length - 1] || 0,
    };
}

const SUP = (n) => String(n).replace(/0/g, '⁰').replace(/1/g, '¹').replace(/2/g, '²').replace(/3/g, '³')
    .replace(/4/g, '⁴').replace(/5/g, '⁵').replace(/6/g, '⁶').replace(/7/g, '⁷').replace(/8/g, '⁸').replace(/9/g, '⁹');
const SUB = (n) => String(n).replace(/0/g, '₀').replace(/1/g, '₁').replace(/2/g, '₂').replace(/3/g, '₃')
    .replace(/4/g, '₄').replace(/5/g, '₅').replace(/6/g, '₆').replace(/7/g, '₇').replace(/8/g, '₈').replace(/9/g, '₉');

const ORBITAL_ORDER = [
    ['1s', 2], ['2s', 2], ['2p', 6], ['3s', 2], ['3p', 6], ['4s', 2], ['3d', 10],
    ['4p', 6], ['5s', 2], ['4d', 10], ['5p', 6], ['6s', 2], ['4f', 14], ['5d', 10],
    ['6p', 6], ['7s', 2], ['5f', 14], ['6d', 10], ['7p', 6],
];
const CONFIG_OVERRIDES = {
    24: '[Ar] 3d⁵ 4s¹', 29: '[Ar] 3d¹⁰ 4s¹', 41: '[Kr] 4d⁴ 5s¹', 42: '[Kr] 4d⁵ 5s¹',
    44: '[Kr] 4d⁷ 5s¹', 45: '[Kr] 4d⁸ 5s¹', 46: '[Kr] 4d¹⁰', 47: '[Kr] 4d¹⁰ 5s¹',
    78: '[Xe] 4f¹⁴ 5d⁹ 6s¹', 79: '[Xe] 4f¹⁴ 5d¹⁰ 6s¹',
};

const SHELL_OVERRIDES = {
    24: [2, 8, 13, 1], 29: [2, 8, 18, 1], 41: [2, 8, 18, 12, 1], 42: [2, 8, 18, 13, 1],
    44: [2, 8, 18, 15, 1], 45: [2, 8, 18, 16, 1], 46: [2, 8, 18, 18], 47: [2, 8, 18, 18, 1],
    57: [2, 8, 18, 18, 9, 2], 58: [2, 8, 18, 19, 9, 2], 64: [2, 8, 18, 25, 9, 2],
    78: [2, 8, 18, 32, 17, 1], 79: [2, 8, 18, 32, 18, 1],
    89: [2, 8, 18, 32, 18, 9, 2], 90: [2, 8, 18, 32, 18, 10, 2], 92: [2, 8, 18, 32, 21, 9, 2],
};

export function getElectronShells(z) {
    if (SHELL_OVERRIDES[z]) return SHELL_OVERRIDES[z].slice();
    let rem = z;
    const shells = [];
    for (const [orb, cap] of ORBITAL_ORDER) {
        if (rem <= 0) break;
        const n = Number(orb[0]);
        const take = Math.min(rem, cap);
        shells[n - 1] = (shells[n - 1] || 0) + take;
        rem -= take;
    }
    return shells.filter(Boolean);
}

export function getElectronConfig(z) {
    if (CONFIG_OVERRIDES[z]) return CONFIG_OVERRIDES[z];
    let rem = z;
    const parts = [];
    for (const [orb, cap] of ORBITAL_ORDER) {
        if (rem <= 0) break;
        const take = Math.min(rem, cap);
        parts.push(`${orb}${SUP(take)}`);
        rem -= take;
    }
    return parts.join(' ');
}

export function parseChemicalFormula(rawFormula) {
    const cleaned = String(rawFormula || '').trim().replace(/\s+/g, '');
    if (!cleaned) return null;
    const segments = cleaned.split(/[*·•]/);
    const totalCounts = {};

    for (const seg of segments) {
        if (!seg) continue;
        let idx = 0;
        let leadMult = 1;
        const leadM = /^\d+/.exec(seg);
        if (leadM) {
            leadMult = parseInt(leadM[0], 10);
            idx = leadM[0].length;
        }
        const stack = [{}];
        while (idx < seg.length) {
            const ch = seg[idx];
            if (ch === '(' || ch === '[') {
                stack.push({});
                idx++;
            } else if (ch === ')' || ch === ']') {
                if (stack.length < 2) throw new Error('Лишняя закрывающая скобка');
                const grp = stack.pop();
                idx++;
                const numM = /^\d+/.exec(seg.slice(idx));
                const mult = numM ? parseInt(numM[0], 10) : 1;
                if (numM) idx += numM[0].length;
                const top = stack[stack.length - 1];
                for (const [k, v] of Object.entries(grp)) top[k] = (top[k] || 0) + v * mult;
            } else if (/[A-Z]/.test(ch)) {
                const elM = /^([A-Z][a-z]?)(\d*)/.exec(seg.slice(idx));
                if (!elM) throw new Error(`Неизвестный символ в «${seg}»`);
                const sym = elM[1];
                if (!ELEMENT_BY_SYM[sym]) throw new Error(`Элемент «${sym}» не найден в таблице Менделеева`);
                const cnt = elM[2] ? parseInt(elM[2], 10) : 1;
                const top = stack[stack.length - 1];
                top[sym] = (top[sym] || 0) + cnt;
                idx += elM[0].length;
            } else {
                throw new Error(`Неожиданный символ «${ch}» в формуле`);
            }
        }
        if (stack.length !== 1) throw new Error('Незакрытая скобка в формуле');
        for (const [k, v] of Object.entries(stack[0])) {
            totalCounts[k] = (totalCounts[k] || 0) + v * leadMult;
        }
    }
    if (Object.keys(totalCounts).length === 0) return null;
    return totalCounts;
}

export function calculateMolarMass(formula, useEgeRounding = true) {
    const counts = parseChemicalFormula(formula);
    if (!counts) return null;
    let total = 0;
    const breakdown = [];
    for (const [sym, count] of Object.entries(counts)) {
        const el = ELEMENT_BY_SYM[sym];
        const ar = useEgeRounding ? el.egeMass : el.mass;
        const subMass = ar * count;
        total += subMass;
        breakdown.push({ sym, name: el.name, count, ar, subMass });
    }
    breakdown.forEach(item => {
        item.percent = total > 0 ? Number(((item.subMass / total) * 100).toFixed(2)) : 0;
    });
    return {
        formula,
        molarMass: Number(total.toFixed(useEgeRounding ? 2 : 3)),
        breakdown,
    };
}

export const SOL_CATIONS = [
    { sym: 'H',   charge: 1, disp: 'H⁺',   poly: false },
    { sym: 'Li',  charge: 1, disp: 'Li⁺',  poly: false },
    { sym: 'Na',  charge: 1, disp: 'Na⁺',  poly: false },
    { sym: 'K',   charge: 1, disp: 'K⁺',   poly: false },
    { sym: 'NH4', charge: 1, disp: 'NH₄⁺', poly: true  },
    { sym: 'Ba',  charge: 2, disp: 'Ba²⁺', poly: false },
    { sym: 'Ca',  charge: 2, disp: 'Ca²⁺', poly: false },
    { sym: 'Mg',  charge: 2, disp: 'Mg²⁺', poly: false },
    { sym: 'Al',  charge: 3, disp: 'Al³⁺', poly: false },
    { sym: 'Zn',  charge: 2, disp: 'Zn²⁺', poly: false },
    { sym: 'Fe',  charge: 2, disp: 'Fe²⁺', poly: false },
    { sym: 'Fe',  charge: 3, disp: 'Fe³⁺', poly: false },
    { sym: 'Cu',  charge: 2, disp: 'Cu²⁺', poly: false },
    { sym: 'Ag',  charge: 1, disp: 'Ag⁺',  poly: false },
    { sym: 'Pb',  charge: 2, disp: 'Pb²⁺', poly: false },
];

export const SOL_ANIONS = [
    { sym: 'OH',     charge: 1, disp: 'OH⁻',      poly: true  },
    { sym: 'F',      charge: 1, disp: 'F⁻',       poly: false },
    { sym: 'Cl',     charge: 1, disp: 'Cl⁻',      poly: false },
    { sym: 'Br',     charge: 1, disp: 'Br⁻',      poly: false },
    { sym: 'I',      charge: 1, disp: 'I⁻',       poly: false },
    { sym: 'S',      charge: 2, disp: 'S²⁻',      poly: false },
    { sym: 'SO3',    charge: 2, disp: 'SO₃²⁻',    poly: true  },
    { sym: 'SO4',    charge: 2, disp: 'SO₄²⁻',    poly: true  },
    { sym: 'NO3',    charge: 1, disp: 'NO₃⁻',     poly: true  },
    { sym: 'CO3',    charge: 2, disp: 'CO₃²⁻',    poly: true  },
    { sym: 'SiO3',   charge: 2, disp: 'SiO₃²⁻',   poly: true  },
    { sym: 'PO4',    charge: 3, disp: 'PO₄³⁻',    poly: true  },
    { sym: 'CH3COO', charge: 1, disp: 'CH₃COO⁻',  poly: true  },
];

export const SOL_MATRIX = [
    ['Р','Р','Р','Р','Р','Р','М','Н','Н','Н','Н','Н','Н','—','Н'],
    ['Р','М','Р','Р','Р','М','Н','Н','М','Р','М','М','Р','Р','Н'],
    ['Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Н','М'],
    ['Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Н','М'],
    ['Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','—','—','Н','Н'],
    ['Р','Р','Р','Р','Р','Р','М','—','—','Н','Н','—','Н','Н','Н'],
    ['Р','Р','Р','Р','Р','Н','Н','М','—','Н','Н','—','—','Н','Н'],
    ['Р','Р','Р','Р','Р','Н','М','Р','Р','Р','Р','Р','Р','М','Н'],
    ['Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р'],
    ['Р','Р','Р','Р','Р','Н','Н','Н','—','Н','Н','—','—','Н','Н'],
    ['Н','Н','Р','Р','—','Н','Н','Н','—','Н','Н','—','—','—','Н'],
    ['Р','Н','Р','Р','Р','Н','Н','Н','Н','Н','Н','Н','Н','Н','Н'],
    ['Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р','Р'],
];

function gcd(a, b) { return b === 0 ? a : gcd(b, a % b); }

export function buildCompoundFormula(cation, anion) {
    if (cation.sym === 'H' && anion.sym === 'OH') return { plain: 'H2O', pretty: 'H₂O' };
    if (anion.sym === 'CH3COO') {
        const c = cation.charge;
        const plain = c === 1 ? `CH3COO${cation.sym}` : `(CH3COO)${c}${cation.sym}`;
        const pretty = c === 1 ? `CH₃COO${cation.sym.replace(/\d+/g, SUB)}` : `(CH₃COO)${SUB(c)}${cation.sym.replace(/\d+/g, SUB)}`;
        return { plain, pretty };
    }
    const g = gcd(cation.charge, anion.charge);
    const nCat = anion.charge / g;
    const nAn = cation.charge / g;
    const fmtPart = (ion, cnt, isPretty) => {
        const base = isPretty ? ion.sym.replace(/\d+/g, SUB) : ion.sym;
        if (cnt === 1) return base;
        const cntStr = isPretty ? SUB(cnt) : String(cnt);
        return ion.poly ? `(${base})${cntStr}` : `${base}${cntStr}`;
    };
    return {
        plain: fmtPart(cation, nCat, false) + fmtPart(anion, nAn, false),
        pretty: fmtPart(cation, nCat, true) + fmtPart(anion, nAn, true),
    };
}

async function insertChemTextToBoard(canvasState, lines) {
    if (!canvasState || !lines || !lines.length) return;
    const dpr = window.devicePixelRatio || 1;
    const cx = ((canvasState.canvas.width / dpr) / 2 - canvasState.panX) / canvasState.zoom;
    const cy = ((canvasState.canvas.height / dpr) / 2 - canvasState.panY) / canvasState.zoom;
    const dark = document.body.classList.contains('dark-theme');
    const html = lines.map(l => `<div>${String(l).replace(/</g, '&lt;')}</div>`).join('');
    const maxLen = lines.reduce((m, s) => Math.max(m, s.length), 20);
    const width = Math.min(540, Math.max(240, maxLen * 11 + 36));
    const height = Math.max(48, lines.length * 28 + 20);
    const textLayer = {
        id: `chem_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: 'text',
        x: Math.round(cx - width / 2), y: Math.round(cy - height / 2),
        width, height, content: html,
        color: dark ? '#e2e8f0' : '#0f172a',
        fontSize: 18, fontFamily: "'Roboto', sans-serif",
        align: 'left', fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none',
        rotation: 0, pivot: { x: 0, y: 0 },
    };
    try { const img = await createTextImage(textLayer); if (img) textLayer.cachedImage = img; } catch (_) {}
    canvasState.layers.push(textLayer);
    if (canvasState.spatialGrid) {
        const box = getBoundingBox(textLayer) || textLayer;
        const sc = Math.floor(box.x / 500), ec = Math.floor((box.x + box.width) / 500);
        const sr = Math.floor(box.y / 500), er = Math.floor((box.y + box.height) / 500);
        for (let r = sr; r <= er; r++) {
            for (let c = sc; c <= ec; c++) {
                const key = `${c}_${r}`;
                if (!canvasState.spatialGrid.has(key)) canvasState.spatialGrid.set(key, []);
                canvasState.spatialGrid.get(key).push(textLayer);
            }
        }
    }
    if (canvasState.tileManager) canvasState.tileManager.invalidateLayer(textLayer, canvasState);
    if (canvasState.saveState) canvasState.saveState({ type: 'creation', before: [], after: cloneLayersForAction([textLayer]) });
    canvasState.selectedLayers = [textLayer];
    if (canvasState.updateFloatingToolbar) canvasState.updateFloatingToolbar();
    if (canvasState.redraw) canvasState.redraw();
    if (canvasState.saveViewState) canvasState.saveViewState();
}

const METAL_CATS = new Set(['alkali', 'alkearth', 'trans', 'post', 'lanth', 'act']);
const NONMETAL_CATS = new Set(['nonmetal', 'halogen', 'noble']);

// --- Модальное окно «Химический справочник» ---
let chemOverlay = null;

export function openChemistryTools(canvasState, initialTab = 'periodic') {
    if (chemOverlay) { chemOverlay.remove(); chemOverlay = null; }

    let activeTab = initialTab; // 'periodic' | 'molar' | 'solubility'
    let searchQuery = '';
    let activeFilter = 'all';
    let selectedEl = ELEMENT_BY_SYM.Fe;
    let formulaStr = 'H2SO4';
    let isDefaultFormula = true;
    let egeRounding = true;
    let sampleGrams = '';
    let selectedSol = { r: 7, c: 5 }; // BaSO4

    const overlay = document.createElement('div');
    overlay.className = 'lt-tpl-overlay';
    overlay.innerHTML = `
        <div class="lt-chem-modal">
            <div class="lt-tpl-head">
                <div class="lt-float-title" style="font-size:15.5px;">
                    <img src="icons_bord/icon-chemistry.png" alt="Химия" style="width:22px;height:22px;">
                    <span>Химический справочник</span>
                </div>
                <button type="button" class="lt-head-btn" data-act="close" title="Закрыть (Esc)">&times;</button>
            </div>
            <div class="lt-chem-tabs">
                <button type="button" class="lt-timer-tab" data-ctab="periodic">Таблица Менделеева</button>
                <button type="button" class="lt-timer-tab" data-ctab="solubility">Таблица растворимости</button>
                <button type="button" class="lt-timer-tab" data-ctab="molar">Молярная масса и ω (%)</button>
            </div>
            <div class="lt-chem-body" data-el="body"></div>
        </div>
    `;

    document.body.appendChild(overlay);
    chemOverlay = overlay;
    const bodyEl = overlay.querySelector('[data-el="body"]');

    const getCenter = () => {
        const dpr = window.devicePixelRatio || 1;
        return {
            x: ((canvasState.canvas.width / dpr) / 2 - canvasState.panX) / canvasState.zoom,
            y: ((canvasState.canvas.height / dpr) / 2 - canvasState.panY) / canvasState.zoom,
        };
    };

    function matchesSearchAndFilter(el) {
        if (activeFilter === 'metals' && !METAL_CATS.has(el.cat)) return false;
        if (activeFilter === 'nonmetals' && !NONMETAL_CATS.has(el.cat)) return false;
        if (activeFilter !== 'all' && activeFilter !== 'metals' && activeFilter !== 'nonmetals' && el.cat !== activeFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        const lat = (LATIN_NAMES[el.sym] || '').toLowerCase();
        return el.sym.toLowerCase().includes(q)
            || el.name.toLowerCase().includes(q)
            || lat.includes(q)
            || String(el.z) === q;
    }

    function renderPeriodic() {
        const mainMap = {};
        ELEMENTS.forEach(e => { if (e.group > 0) mainMap[`${e.period}_${e.group}`] = e; });
        const lanths = ELEMENTS.filter(e => e.z >= 58 && e.z <= 71);
        const acts = ELEMENTS.filter(e => e.z >= 90 && e.z <= 103);

        const renderCell = (el) => {
            if (!el) return `<div class="lt-pt-empty"></div>`;
            return `
                <button type="button" class="lt-pt-cell cat-${el.cat}" data-z="${el.z}" title="${el.z}. ${el.name} (${el.sym}) · Ar = ${el.mass}">
                    <span class="lt-pt-z">${el.z}</span>
                    <b class="lt-pt-sym">${el.sym}</b>
                    <span class="lt-pt-m">${el.egeMass}</span>
                </button>
            `;
        };

        let mainGridHtml = `<div class="lt-pt-corner"></div>`;
        for (let g = 1; g <= 18; g++) {
            mainGridHtml += `<div class="lt-pt-ghdr"><b>${g}</b><span>${getRomanGroup(g)}</span></div>`;
        }
        for (let p = 1; p <= 7; p++) {
            mainGridHtml += `<div class="lt-pt-phdr">${p}</div>`;
            for (let g = 1; g <= 18; g++) {
                mainGridHtml += renderCell(mainMap[`${p}_${g}`]);
            }
        }

        const filters = [
            ['all', 'Все (118)'], ['metals', 'Металлы'], ['nonmetals', 'Неметаллы'],
            ['alkali', 'Щелочные'], ['halogen', 'Галогены'], ['noble', 'Инертные'], ['trans', 'd-металлы'],
        ];

        bodyEl.innerHTML = `
            <div class="lt-chem-toolbar">
                <div class="lt-chem-searchbox">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input type="text" data-el="ptSearch" value="${searchQuery.replace(/"/g, '&quot;')}" placeholder="Поиск элемента: Fe, Железо, Ferrum или 26...">
                    <button type="button" class="lt-chem-clear" data-act="clear-q" title="Очистить" style="display:${searchQuery ? '' : 'none'};">&times;</button>
                </div>
                <div class="lt-chem-filters">
                    ${filters.map(([id, lbl]) => `<button type="button" class="lt-chip ${activeFilter === id ? 'active' : ''}" data-flt="${id}">${lbl}</button>`).join('')}
                </div>
            </div>

            <div class="lt-chem-hero" data-el="hero"></div>

            <div class="lt-pt-scroll">
                <div class="lt-pt-grid-labeled">${mainGridHtml}</div>
                <div class="lt-pt-fblock">
                    <div class="lt-pt-frow"><span class="lt-pt-flbl">Лантаноиды (58–71)</span>${lanths.map(renderCell).join('')}</div>
                    <div class="lt-pt-frow"><span class="lt-pt-flbl">Актиноиды (90–103)</span>${acts.map(renderCell).join('')}</div>
                </div>
            </div>
        `;

        const heroEl = bodyEl.querySelector('[data-el="hero"]');
        const sIn = bodyEl.querySelector('[data-el="ptSearch"]');
        const clearBtn = bodyEl.querySelector('[data-act="clear-q"]');

        const updateSelectionAndHighlights = () => {
            const sel = selectedEl || ELEMENT_BY_SYM.Fe;
            const d = getElementDetails(sel);

            // Обновляем подсветку сетки БЕЗ перерисовки DOM!
            bodyEl.querySelectorAll('.lt-pt-cell[data-z]').forEach(btn => {
                const el = ELEMENTS[Number(btn.dataset.z) - 1];
                const ok = matchesSearchAndFilter(el);
                btn.classList.toggle('is-dim', !ok);
                btn.classList.toggle('is-sel', el.z === sel.z);
            });
            bodyEl.querySelectorAll('[data-flt]').forEach(b => b.classList.toggle('active', b.dataset.flt === activeFilter));
            clearBtn.style.display = searchQuery ? '' : 'none';

            heroEl.innerHTML = `
                <div class="lt-chem-hero-left">
                    <div class="lt-chem-tile cat-${sel.cat}">
                        <span class="lt-chem-tile-z">${sel.z}</span>
                        <b class="lt-chem-tile-sym">${sel.sym}</b>
                        <span class="lt-chem-tile-m">${sel.egeMass}</span>
                    </div>
                    <div class="lt-chem-hero-info">
                        <div class="lt-chem-hero-title">
                            <b>${sel.name}</b>
                            ${d.latin ? `<span class="lt-chem-latin">${d.latin}</span>` : ''}
                            <span class="lt-chem-pill">${CAT_LABELS[sel.cat]}</span>
                            <span class="lt-chem-pill">Пер. ${sel.period} · ${d.romanGroup}</span>
                        </div>
                        <div class="lt-chem-props-grid">
                            <div class="lt-chem-prop"><span>Частицы</span><b>p⁺ ${d.protons} · n⁰ ${d.neutrons} · e⁻ ${d.electrons}</b></div>
                            <div class="lt-chem-prop"><span>Степени окисл.</span><b>${d.oxidation}</b></div>
                            <div class="lt-chem-prop"><span>ЭО (Полинг)</span><b>${d.en !== null ? d.en : '—'}</b></div>
                            <div class="lt-chem-prop"><span>Оксиды</span><b>${d.oxideType}</b></div>
                            <div class="lt-chem-prop"><span>Ar (ЕГЭ / точн.)</span><b>${sel.egeMass} / ${sel.mass}</b></div>
                            <div class="lt-chem-prop"><span>Слои / Формула</span><code>[${d.shells.join(', ')}] · ${d.config}</code></div>
                        </div>
                    </div>
                </div>
                <div class="lt-chem-hero-actions">
                    <button type="button" class="lt-btn-primary" data-act="el-board" title="Вывести интерактивную карточку элемента с моделью атома Бора на доску">Карточку на доску</button>
                    <button type="button" class="lt-btn-sec" data-act="pt-board" title="Вывести интерактивную Таблицу Менделеева на доску">Таблицу на доску</button>
                    <button type="button" class="lt-mini-btn" data-act="to-formula" title="Открыть калькулятор молярной массы с этим элементом">Посчитать M (${sel.sym})</button>
                </div>
            `;

            heroEl.querySelector('[data-act="to-formula"]').addEventListener('click', () => {
                // Если формула ещё дефолтная ('H2SO4') или пустая — подставляем сам элемент (а не H2SO4Fe!)
                if (isDefaultFormula || !formulaStr.trim()) {
                    formulaStr = sel.sym;
                    isDefaultFormula = false;
                } else {
                    formulaStr = formulaStr.trim() + sel.sym;
                }
                activeTab = 'molar';
                render();
            });
            heroEl.querySelector('[data-act="el-board"]').addEventListener('click', () => {
                const c = getCenter();
                import('./chemWidgetsLayer.js?v=1.4.27').then(m => {
                    m.addChemElementToBoard(canvasState, { z: sel.z, x: c.x, y: c.y });
                }).catch(() => {});
                closeModal();
            });
            heroEl.querySelector('[data-act="pt-board"]').addEventListener('click', () => {
                const c = getCenter();
                import('./chemWidgetsLayer.js?v=1.4.27').then(m => {
                    m.addPeriodicTableToBoard(canvasState, { selectedZ: sel.z, filter: activeFilter, x: c.x, y: c.y });
                }).catch(() => {});
                closeModal();
            });
        };

        sIn.addEventListener('keydown', e => e.stopPropagation());
        sIn.addEventListener('input', () => {
            searchQuery = sIn.value;
            const q = searchQuery.trim().toLowerCase();
            if (q) {
                const exact = ELEMENTS.find(e => e.sym.toLowerCase() === q || String(e.z) === q || e.name.toLowerCase() === q)
                    || ELEMENTS.find(e => matchesSearchAndFilter(e));
                if (exact) selectedEl = exact;
            }
            updateSelectionAndHighlights();
        });
        clearBtn.addEventListener('click', () => {
            searchQuery = ''; sIn.value = ''; sIn.focus(); updateSelectionAndHighlights();
        });
        bodyEl.querySelectorAll('[data-flt]').forEach(b => b.addEventListener('click', () => {
            activeFilter = b.dataset.flt;
            updateSelectionAndHighlights();
        }));
        bodyEl.querySelectorAll('.lt-pt-cell[data-z]').forEach(btn => btn.addEventListener('click', () => {
            selectedEl = ELEMENTS[Number(btn.dataset.z) - 1] || selectedEl;
            updateSelectionAndHighlights();
        }));

        updateSelectionAndHighlights();
    }

    function renderMolar() {
        let calc = null, errMsg = '';
        try { calc = calculateMolarMass(formulaStr, egeRounding); } catch (err) { errMsg = err.message; }
        const mNum = parseFloat(String(sampleGrams).replace(',', '.'));
        const moles = (calc && Number.isFinite(mNum) && mNum >= 0 && calc.molarMass > 0)
            ? Number((mNum / calc.molarMass).toFixed(4)) : null;
        const gasVol = moles !== null ? Number((moles * 22.4).toFixed(3)) : null;

        bodyEl.innerHTML = `
            <div class="lt-molar-top">
                <input type="text" class="lt-tpl-input" data-el="formIn" value="${formulaStr.replace(/"/g, '&quot;')}" placeholder="Напр.: H2SO4, Ca(OH)2, CuSO4*5H2O">
                <button type="button" class="lt-mini-btn" data-act="clear-form" title="Очистить формулу">Очистить</button>
                <button type="button" class="lt-mini-btn ${egeRounding ? 'active' : ''}" data-act="toggle-ege">${egeRounding ? 'Округл. ЕГЭ' : 'Точные Ar'}</button>
            </div>
            <div class="lt-trig-eq-row">
                ${['2', '3', '4', 'O', 'H', '(OH)', '(SO4)', '(NO3)', '(CO3)', '*5H2O'].map(tok =>
                    `<button type="button" class="lt-chip" data-fadd="${tok}">+${tok}</button>`
                ).join('')}
                <span style="width:8px;"></span>
                ${['H2SO4', 'Ca(OH)2', 'Al2(SO4)3', 'KMnO4', 'CuSO4*5H2O', 'Na2CO3'].map(f =>
                    `<button type="button" class="lt-chip" data-fpreset="${f}">${f}</button>`
                ).join('')}
            </div>
            ${errMsg ? `<div class="lt-radix-err">${errMsg}</div>` : (calc ? `
                <div class="lt-molar-res">
                    <div class="lt-molar-big">M(${formulaStr}) = <b>${calc.molarMass} г/моль</b></div>
                    <div class="lt-molar-table">
                        ${calc.breakdown.map(b => `
                            <div class="lt-molar-row">
                                <b>${b.sym}</b>
                                <span>${b.name}</span>
                                <code>${b.count} × ${b.ar} = ${Number(b.subMass.toFixed(2))}</code>
                                <span class="lt-molar-pct">ω = <b>${b.percent}%</b></span>
                            </div>
                        `).join('')}
                    </div>
                    <div class="lt-molar-nbox">
                        <span>Масса m (г):</span>
                        <input type="text" class="lt-num-in" style="width:92px;" data-el="gramsIn" value="${sampleGrams}" placeholder="Напр. 9.8">
                        ${moles !== null ? `<span>n = <b>${moles} моль</b> · V(газ, н.у.) = <b>${gasVol} л</b></span>` : '<span class="lt-muted-hint">Введите массу для расчёта n = m/M</span>'}
                    </div>
                </div>
                <div class="lt-radix-actions">
                    <button type="button" class="lt-btn-primary" data-act="insert-molar">Вставить расчёт на доску</button>
                </div>
            ` : '')}
        `;

        const fIn = bodyEl.querySelector('[data-el="formIn"]');
        fIn.addEventListener('input', () => {
            formulaStr = fIn.value; isDefaultFormula = false; renderMolar();
            const r = bodyEl.querySelector('[data-el="formIn"]');
            if (r) { r.focus(); r.setSelectionRange(formulaStr.length, formulaStr.length); }
        });
        fIn.addEventListener('keydown', e => e.stopPropagation());
        bodyEl.querySelector('[data-act="clear-form"]').addEventListener('click', () => {
            formulaStr = ''; isDefaultFormula = false; renderMolar();
            bodyEl.querySelector('[data-el="formIn"]')?.focus();
        });
        bodyEl.querySelectorAll('[data-fadd]').forEach(btn => btn.addEventListener('click', () => {
            formulaStr = (isDefaultFormula ? '' : formulaStr) + btn.dataset.fadd;
            isDefaultFormula = false;
            renderMolar();
            bodyEl.querySelector('[data-el="formIn"]')?.focus();
        }));

        const gIn = bodyEl.querySelector('[data-el="gramsIn"]');
        if (gIn) {
            gIn.addEventListener('input', () => {
                sampleGrams = gIn.value; renderMolar();
                const r = bodyEl.querySelector('[data-el="gramsIn"]');
                if (r) { r.focus(); r.setSelectionRange(sampleGrams.length, sampleGrams.length); }
            });
            gIn.addEventListener('keydown', e => e.stopPropagation());
        }
        bodyEl.querySelector('[data-act="toggle-ege"]').addEventListener('click', () => { egeRounding = !egeRounding; renderMolar(); });
        bodyEl.querySelectorAll('[data-fpreset]').forEach(btn => btn.addEventListener('click', () => { formulaStr = btn.dataset.fpreset; isDefaultFormula = false; renderMolar(); }));
        bodyEl.querySelector('[data-act="insert-molar"]')?.addEventListener('click', () => {
            if (!calc) return;
            const sumExpr = calc.breakdown.map(b => `${b.count}·${b.ar}`).join(' + ');
            const lines = [`M(${formulaStr}) = ${sumExpr} = ${calc.molarMass} г/моль`, `ω: ${calc.breakdown.map(b => `${b.sym} ${b.percent}%`).join(', ')}`];
            if (moles !== null) lines.push(`При m = ${mNum} г: n = ${moles} моль`);
            insertChemTextToBoard(canvasState, lines);
            closeModal();
        });
    }

    function renderSolubility() {
        const cat = SOL_CATIONS[selectedSol.c];
        const an = SOL_ANIONS[selectedSol.r];
        const code = SOL_MATRIX[selectedSol.r][selectedSol.c];
        const comp = buildCompoundFormula(cat, an);
        let massTxt = '';
        try { const c = calculateMolarMass(comp.plain, true); if (c) massTxt = ` · M = ${c.molarMass} г/моль`; } catch (_) {}
        const codeDesc = {
            'Р': 'Растворимое вещество', 'М': 'Малорастворимое вещество',
            'Н': 'Нерастворимое (выпадает в осадок ↓)', '—': 'Разлагается водой или не существует',
        }[code] || '';

        bodyEl.innerHTML = `
            <div class="lt-sol-info">
                <div><b>${comp.pretty}</b> — ${codeDesc}${massTxt}</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="lt-mini-btn" data-act="sol-molar">Посчитать M</button>
                    <button type="button" class="lt-mini-btn" data-act="sol-board">Формулу на доску</button>
                    <button type="button" class="lt-btn-primary" style="padding:5px 12px;font-size:12px;" data-act="sol-table-board">Таблицу на доску</button>
                </div>
            </div>
            <div class="lt-sol-wrap">
                <table class="lt-sol-table">
                    <thead>
                        <tr>
                            <th>Ионы</th>
                            ${SOL_CATIONS.map((c, ci) => `<th class="${ci === selectedSol.c ? 'is-hi' : ''}">${c.disp}</th>`).join('')}
                        </tr>
                    </thead>
                    <tbody>
                        ${SOL_ANIONS.map((a, ri) => `
                            <tr>
                                <th class="${ri === selectedSol.r ? 'is-hi' : ''}">${a.disp}</th>
                                ${SOL_CATIONS.map((_, ci) => {
                                    const v = SOL_MATRIX[ri][ci];
                                    const cls = v === 'Р' ? 'sol-r' : v === 'М' ? 'sol-m' : v === 'Н' ? 'sol-n' : 'sol-d';
                                    const sel = (ri === selectedSol.r && ci === selectedSol.c) ? 'is-sel' : '';
                                    return `<td><button type="button" class="lt-sol-cell ${cls} ${sel}" data-sr="${ri}" data-sc="${ci}">${v}</button></td>`;
                                }).join('')}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;

        bodyEl.querySelectorAll('.lt-sol-cell').forEach(btn => btn.addEventListener('click', () => {
            selectedSol = { r: Number(btn.dataset.sr), c: Number(btn.dataset.sc) };
            renderSolubility();
        }));
        bodyEl.querySelector('[data-act="sol-molar"]').addEventListener('click', () => {
            formulaStr = comp.plain; isDefaultFormula = false; activeTab = 'molar'; render();
        });
        bodyEl.querySelector('[data-act="sol-board"]').addEventListener('click', () => {
            const arrow = code === 'Н' ? ' ↓ (осадок)' : ` (${codeDesc.toLowerCase()})`;
            insertChemTextToBoard(canvasState, [`${comp.pretty}${arrow}${massTxt}`]);
            closeModal();
        });
        bodyEl.querySelector('[data-act="sol-table-board"]').addEventListener('click', () => {
            const c = getCenter();
            import('./chemWidgetsLayer.js?v=1.4.27').then(m => {
                m.addSolubilityTableToBoard(canvasState, { selectedR: selectedSol.r, selectedC: selectedSol.c, x: c.x, y: c.y });
            }).catch(() => {});
            closeModal();
        });
    }

    function render() {
        overlay.querySelectorAll('[data-ctab]').forEach(b => b.classList.toggle('active', b.dataset.ctab === activeTab));
        if (activeTab === 'periodic') renderPeriodic();
        else if (activeTab === 'molar') renderMolar();
        else renderSolubility();
    }

    const closeModal = () => {
        window.removeEventListener('keydown', onKey);
        overlay.remove();
        chemOverlay = null;
    };
    const onKey = (e) => { if (e.key === 'Escape') closeModal(); };
    window.addEventListener('keydown', onKey);

    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
    overlay.querySelector('[data-act="close"]').addEventListener('click', closeModal);
    overlay.querySelectorAll('[data-ctab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.ctab; render(); }));

    render();
}
// --- END OF FILE js/chemistryTools.js ---
