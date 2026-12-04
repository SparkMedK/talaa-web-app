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
exports.endTurn = exports.startTurn = exports.createRound = exports.evaluateRoundCompletion = exports.computeNextTurnInfo = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const Round_model_1 = __importDefault(require("../models/Round.model"));
const Turn_model_1 = __importDefault(require("../models/Turn.model"));
const Game_model_1 = __importDefault(require("../models/Game.model"));
const Team_model_1 = __importDefault(require("../models/Team.model"));
const TeamPlayer_model_1 = __importDefault(require("../models/TeamPlayer.model"));
const wordGenerator_1 = require("../utils/wordGenerator");
const errors_1 = require("../utils/errors");
/**
 * Determine which team and describer are up next in the active round.
 * Picks the first team (by order) that has not yet played a turn in the round,
 * so deleted teams do not disrupt turn rotation.
 */
const computeNextTurnInfo = (gameId, roundId) => __awaiter(void 0, void 0, void 0, function* () {
    const teams = yield Team_model_1.default.find({ gameId }).sort({ order: 1 });
    if (teams.length === 0)
        return null;
    const roundTurns = yield Turn_model_1.default.find({ roundId }).sort({ startTime: 1, _id: 1 });
    const playedTeamIds = new Set(roundTurns.map(t => t.teamId.toString()));
    let nextTeam = teams.find(t => !playedTeamIds.has(t._id.toString()));
    if (!nextTeam) {
        // Fallback if all existing teams already have a turn in this round
        const lastTurn = yield Turn_model_1.default.findOne({ gameId }).sort({ startTime: -1, _id: -1 });
        if (!lastTurn) {
            nextTeam = teams[0];
        }
        else {
            const lastTeamIndex = teams.findIndex(t => t._id.toString() === lastTurn.teamId.toString());
            const nextTeamIndex = (lastTeamIndex + 1) % teams.length;
            nextTeam = teams[nextTeamIndex];
        }
    }
    const teamMembers = yield TeamPlayer_model_1.default.find({ teamId: nextTeam._id }).sort({ _id: 1 });
    if (teamMembers.length === 0)
        return null;
    const completedTurnsCount = yield Turn_model_1.default.countDocuments({
        gameId,
        teamId: nextTeam._id,
        status: 'COMPLETED'
    });
    const describerIndex = completedTurnsCount % teamMembers.length;
    return {
        teamId: nextTeam._id.toString(),
        describerId: teamMembers[describerIndex].userId.toString()
    };
});
exports.computeNextTurnInfo = computeNextTurnInfo;
/**
 * Check whether the current round has completed (all remaining teams have played),
 * mark the round COMPLETED, and either finish the game or start a tie-breaker round.
 */
const evaluateRoundCompletion = (gameId, roundId, completedTeamId) => __awaiter(void 0, void 0, void 0, function* () {
    const game = yield Game_model_1.default.findById(gameId);
    if (!game || game.status !== 'PLAYING')
        return;
    const round = yield Round_model_1.default.findById(roundId);
    if (!round || round.status === 'COMPLETED')
        return;
    const teams = yield Team_model_1.default.find({ gameId }).sort({ order: 1 });
    if (teams.length === 0)
        return;
    const roundTurns = yield Turn_model_1.default.find({ roundId });
    const completedRoundTeamIds = new Set(roundTurns.filter(t => t.status === 'COMPLETED').map(t => t.teamId.toString()));
    const lastTeam = teams[teams.length - 1];
    const isLastTeamInRotation = completedTeamId
        ? lastTeam._id.toString() === completedTeamId.toString()
        : false;
    const allTeamsPlayed = teams.every(t => completedRoundTeamIds.has(t._id.toString()));
    if (!isLastTeamInRotation && !allTeamsPlayed)
        return;
    // Mark the current round completed once the rotation finishes
    round.status = 'COMPLETED';
    yield round.save();
    const maxScore = Math.max(...teams.map(t => t.score));
    if (maxScore >= game.winningScore) {
        const winners = teams.filter(t => t.score === maxScore);
        if (winners.length === 1) {
            game.status = 'FINISHED';
            yield game.save();
        }
        else {
            // Tie scenario: automatically create a tie-breaker round
            const nextRoundNumber = (game.currentRound || round.roundNumber) + 1;
            const newRound = new Round_model_1.default({
                gameId,
                roundNumber: nextRoundNumber,
                status: 'ACTIVE'
            });
            yield newRound.save();
            game.currentRound = nextRoundNumber;
            yield game.save();
        }
    }
});
exports.evaluateRoundCompletion = evaluateRoundCompletion;
const createRound = (gameId, adminId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(gameId))
        throw new errors_1.HttpError(400, 'Invalid game ID');
    const game = yield Game_model_1.default.findById(gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (game.adminId.toString() !== adminId)
        throw new errors_1.HttpError(403, 'Unauthorized');
    if (game.status === 'LOBBY')
        throw new errors_1.HttpError(400, 'Game has not started yet');
    if (game.status === 'FINISHED')
        throw new errors_1.HttpError(400, 'Game is finished');
    const existingActiveRound = yield Round_model_1.default.findOne({ gameId, status: 'ACTIVE' });
    if (existingActiveRound) {
        throw new errors_1.HttpError(400, 'A round is already in progress');
    }
    const teams = yield Team_model_1.default.find({ gameId });
    if (teams.length < 2) {
        throw new errors_1.HttpError(400, 'At least 2 teams are required to start a round');
    }
    const lastRound = yield Round_model_1.default.findOne({ gameId }).sort({ roundNumber: -1 });
    const roundNumber = lastRound ? lastRound.roundNumber + 1 : 1;
    const round = new Round_model_1.default({
        gameId,
        roundNumber,
        status: 'ACTIVE'
    });
    yield round.save();
    game.currentRound = roundNumber;
    yield game.save();
    return round;
});
exports.createRound = createRound;
const startTurn = (roundId, callerId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(roundId))
        throw new errors_1.HttpError(400, 'Invalid round ID');
    const round = yield Round_model_1.default.findById(roundId);
    if (!round)
        throw new errors_1.HttpError(404, 'Round not found');
    if (round.status !== 'ACTIVE')
        throw new errors_1.HttpError(400, 'Round is already completed');
    const game = yield Game_model_1.default.findById(round.gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (game.status !== 'PLAYING')
        throw new errors_1.HttpError(400, 'Game is not active');
    const activeTurn = yield Turn_model_1.default.findOne({ gameId: round.gameId, status: 'ACTIVE' });
    if (activeTurn)
        throw new errors_1.HttpError(400, 'A turn is already in progress');
    const teams = yield Team_model_1.default.find({ gameId: round.gameId }).sort({ order: 1 });
    if (teams.length === 0)
        throw new errors_1.HttpError(400, 'No teams found for this game');
    const nextTurnInfo = yield (0, exports.computeNextTurnInfo)(round.gameId, round._id);
    if (!nextTurnInfo) {
        throw new errors_1.HttpError(400, 'No eligible team or players found for the next turn');
    }
    const nextTeam = teams.find(t => t._id.toString() === nextTurnInfo.teamId);
    const teamMembers = yield TeamPlayer_model_1.default.find({ teamId: nextTeam._id }).sort({ _id: 1 });
    if (teamMembers.length === 0) {
        throw new errors_1.HttpError(400, `Team ${nextTeam.name} has no players assigned`);
    }
    // Ensure caller is from the active team
    const teamIdsInGame = teams.map(t => t._id);
    const caller = yield TeamPlayer_model_1.default.findOne({ userId: callerId, teamId: { $in: teamIdsInGame } });
    if (!caller || caller.teamId.toString() !== nextTeam._id.toString()) {
        throw new errors_1.HttpError(403, `It is not your team's turn. It is ${nextTeam.name}'s turn.`);
    }
    // Avoid repeating words already used in this game when possible
    const previousTurns = yield Turn_model_1.default.find({ gameId: round.gameId }).select('words');
    const usedWords = previousTurns.flatMap(t => t.words);
    const words = (0, wordGenerator_1.generateWords)(5, usedWords);
    const turn = new Turn_model_1.default({
        roundId,
        gameId: round.gameId,
        teamId: nextTeam._id,
        describerId: nextTurnInfo.describerId,
        words,
        startTime: new Date(),
        duration: 30,
        status: 'ACTIVE'
    });
    yield turn.save();
    return turn;
});
exports.startTurn = startTurn;
const endTurn = (turnId, callerId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(turnId))
        throw new errors_1.HttpError(400, 'Invalid turn ID');
    const existingTurn = yield Turn_model_1.default.findById(turnId);
    if (!existingTurn)
        throw new errors_1.HttpError(404, 'Turn not found');
    if (existingTurn.status === 'COMPLETED')
        return existingTurn;
    const game = yield Game_model_1.default.findById(existingTurn.gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (callerId) {
        const isAdmin = game.adminId.toString() === callerId;
        const isDescriber = existingTurn.describerId.toString() === callerId;
        const isExpired = Date.now() >= new Date(existingTurn.startTime).getTime() + existingTurn.duration * 1000;
        if (!isAdmin && !isDescriber) {
            // Allow other players in the same game to end an expired turn, but block premature ending
            const User = (yield Promise.resolve().then(() => __importStar(require('../models/User.model')))).default;
            const caller = yield User.findById(callerId);
            if (!caller || caller.gameId.toString() !== game._id.toString()) {
                throw new errors_1.HttpError(403, 'Unauthorized');
            }
            if (!isExpired) {
                throw new errors_1.HttpError(403, 'Only the describer or admin can end a turn before time expires');
            }
        }
    }
    // Atomic transition prevents duplicate round completion on concurrent calls
    const updatedTurn = yield Turn_model_1.default.findOneAndUpdate({ _id: turnId, status: 'ACTIVE' }, { $set: { status: 'COMPLETED' } }, { new: true });
    if (!updatedTurn) {
        return yield Turn_model_1.default.findById(turnId);
    }
    yield (0, exports.evaluateRoundCompletion)(updatedTurn.gameId, updatedTurn.roundId, updatedTurn.teamId);
    return updatedTurn;
});
exports.endTurn = endTurn;
