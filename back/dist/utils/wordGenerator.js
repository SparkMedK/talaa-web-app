"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateWords = void 0;
const WORD_LIST = [
    'Apple', 'Banana', 'Cherry', 'Date', 'Elderberry', 'Fig', 'Grape', 'Honeydew',
    'Ice', 'Jackfruit', 'Kiwi', 'Lemon', 'Mango', 'Nectarine', 'Orange', 'Papaya',
    'Quince', 'Raspberry', 'Strawberry', 'Tangerine', 'Vanilla', 'Watermelon',
    'Yam', 'Zucchini', 'Car', 'Bus', 'Train', 'Plane', 'Bike', 'Ship', 'Boat',
    'Rocket', 'Submarine', 'Helicopter', 'Guitar', 'Piano', 'Drums', 'Violin',
    'Camera', 'Compass', 'Telescope', 'Backpack', 'Umbrella', 'Lighthouse',
    'Volcano', 'Glacier', 'Desert', 'Waterfall', 'Rainbow', 'Thunder', 'Wizard',
    'Astronaut', 'Detective', 'Pirate', 'Dragon', 'Phoenix', 'Penguin', 'Dolphin',
    'Elephant', 'Giraffe', 'Kangaroo', 'Octopus', 'Butterfly', 'Chameleon'
];
const shuffleArray = (items) => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
};
const generateWords = (count = 5, excludeWords = []) => {
    const excluded = new Set(excludeWords.map(w => w.toLowerCase()));
    const freshWords = shuffleArray(WORD_LIST.filter(w => !excluded.has(w.toLowerCase())));
    if (freshWords.length >= count) {
        return freshWords.slice(0, count);
    }
    // Fallback to full pool if most words have already been used in this game
    const remaining = shuffleArray(WORD_LIST.filter(w => !freshWords.includes(w)));
    return [...freshWords, ...remaining].slice(0, count);
};
exports.generateWords = generateWords;
