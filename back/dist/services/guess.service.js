"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.submitGuess = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const Guess_model_1 = __importDefault(require("../models/Guess.model"));
const Turn_model_1 = __importDefault(require("../models/Turn.model"));
const Team_model_1 = __importDefault(require("../models/Team.model"));
const Game_model_1 = __importDefault(require("../models/Game.model"));
const TeamPlayer_model_1 = __importDefault(require("../models/TeamPlayer.model"));
const errors_1 = require("../utils/errors");
const submitGuess = (turnId, userId, input) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(turnId))
        throw new errors_1.HttpError(400, 'Invalid turn ID');
    const trimmedInput = typeof input === 'string' ? input.trim() : '';
    if (!trimmedInput)
        throw new errors_1.HttpError(400, 'Input is required');
    const turn = yield Turn_model_1.default.findById(turnId);
    if (!turn)
        throw new errors_1.HttpError(404, 'Turn not found');
    if (turn.status !== 'ACTIVE')
        throw new errors_1.HttpError(400, 'Turn is not active');
    const game = yield Game_model_1.default.findById(turn.gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (game.status === 'FINISHED')
        throw new errors_1.HttpError(400, 'Game is finished');
    // Only members of the active team (describer marking solved or teammates guessing) can submit
    const isTeamMember = yield TeamPlayer_model_1.default.findOne({ teamId: turn.teamId, userId });
    if (!isTeamMember) {
        throw new errors_1.HttpError(403, 'Only members of the active team can submit guesses');
    }
    // Enforce server-side turn timer
    const turnEndTime = new Date(turn.startTime).getTime() + turn.duration * 1000;
    if (Date.now() > turnEndTime) {
        throw new errors_1.HttpError(400, 'Turn time has expired');
    }
    const normalizedInput = trimmedInput.toLowerCase();
    const matchedWord = turn.words.find(w => w.toLowerCase() === normalizedInput);
    let points = 0;
    let currentTurnState = turn;
    if (matchedWord) {
        if (turn.solvedWords.some(w => w.toLowerCase() === normalizedInput)) {
            throw new errors_1.HttpError(400, 'Word already solved');
        }
        // Atomic update prevents duplicate scoring if two teammates guess the same word simultaneously
        const updatedTurn = yield Turn_model_1.default.findOneAndUpdate({ _id: turnId, status: 'ACTIVE', solvedWords: { $ne: matchedWord } }, { $push: { solvedWords: matchedWord } }, { new: true });
        if (!updatedTurn) {
            throw new errors_1.HttpError(400, 'Word already solved or turn ended');
        }
        points = 1;
        currentTurnState = updatedTurn;
        yield Team_model_1.default.findByIdAndUpdate(turn.teamId, { $inc: { score: points } });
        if (updatedTurn.solvedWords.length === updatedTurn.words.length) {
            const { endTurn } = yield Promise.resolve().then(() => __importStar(require('./round.service')));
            const endedTurn = yield endTurn(turnId);
            if (endedTurn) {
                currentTurnState = endedTurn;
            }
        }
    }
    const guess = new Guess_model_1.default({
        turnId,
        userId,
        input: trimmedInput,
        points
    });
    yield guess.save();
    return { guess, turn: currentTurnState };
});
exports.submitGuess = submitGuess;
