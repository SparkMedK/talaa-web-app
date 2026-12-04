"use strict";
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
exports.deleteTeam = exports.kickPlayer = exports.leaveGame = exports.joinGame = exports.restartGame = exports.startGame = exports.getGameState = exports.createGame = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const Game_model_1 = __importDefault(require("../models/Game.model"));
const User_model_1 = __importDefault(require("../models/User.model"));
const Team_model_1 = __importDefault(require("../models/Team.model"));
const TeamPlayer_model_1 = __importDefault(require("../models/TeamPlayer.model"));
const Round_model_1 = __importDefault(require("../models/Round.model"));
const Turn_model_1 = __importDefault(require("../models/Turn.model"));
const Guess_model_1 = __importDefault(require("../models/Guess.model"));
const errors_1 = require("../utils/errors");
const round_service_1 = require("./round.service");
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const findGameByIdOrCode = (gameIdOrCode) => __awaiter(void 0, void 0, void 0, function* () {
    const trimmed = (gameIdOrCode || '').trim();
    if (!trimmed)
        return null;
    if (trimmed.length === 24 && mongoose_1.default.Types.ObjectId.isValid(trimmed)) {
        return yield Game_model_1.default.findById(trimmed);
    }
    return yield Game_model_1.default.findOne({ code: trimmed.toUpperCase() });
});
const generateUniqueCode = () => __awaiter(void 0, void 0, void 0, function* () {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    let isUnique = false;
    while (!isUnique) {
        code = '';
        for (let i = 0; i < 6; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        const existingGame = yield Game_model_1.default.findOne({ code });
        if (!existingGame) {
            isUnique = true;
        }
    }
    return code;
});
const createGame = (input) => __awaiter(void 0, void 0, void 0, function* () {
    const nickname = typeof input.nickname === 'string' ? input.nickname.trim() : '';
    if (!nickname) {
        throw new errors_1.HttpError(400, 'Nickname is required');
    }
    const maxPlayers = typeof input.maxPlayers === 'number' && Number.isFinite(input.maxPlayers) && input.maxPlayers >= 2
        ? Math.floor(input.maxPlayers)
        : 10;
    const language = input.language === 'EN' ? 'EN' : 'EN';
    const code = yield generateUniqueCode();
    const gameId = new mongoose_1.default.Types.ObjectId();
    const user = new User_model_1.default({
        nickname,
        role: 'ADMIN',
        gameId
    });
    const game = new Game_model_1.default({
        _id: gameId,
        code,
        adminId: user._id,
        maxPlayers,
        language
    });
    yield game.save();
    yield user.save();
    const gameState = yield (0, exports.getGameState)(game._id.toString(), user._id.toString());
    return Object.assign({ gameId: game._id, userId: user._id }, gameState);
});
exports.createGame = createGame;
const getGameState = (gameIdOrCode, viewerUserId) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const game = yield findGameByIdOrCode(gameIdOrCode);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    const gameId = game._id;
    const users = yield User_model_1.default.find({ gameId });
    const teams = yield Team_model_1.default.find({ gameId }).sort({ order: 1 });
    const rounds = yield Round_model_1.default.find({ gameId }).sort({ roundNumber: 1 });
    const turns = yield Turn_model_1.default.find({ gameId }).sort({ startTime: 1, _id: 1 });
    const teamIds = teams.map(t => t._id);
    const teamPlayers = yield TeamPlayer_model_1.default.find({ teamId: { $in: teamIds } });
    // Determine viewer's team to mask secret words on active turns for active-team guessers
    const validViewerId = viewerUserId && mongoose_1.default.Types.ObjectId.isValid(viewerUserId) ? viewerUserId : null;
    const viewerTeamId = validViewerId
        ? (_a = teamPlayers.find(tp => tp.userId.toString() === validViewerId)) === null || _a === void 0 ? void 0 : _a.teamId.toString()
        : null;
    const sanitizedTurns = turns.map(turn => {
        const obj = turn.toObject();
        if (obj.status === 'ACTIVE' &&
            validViewerId &&
            viewerTeamId &&
            obj.teamId.toString() === viewerTeamId &&
            obj.describerId.toString() !== validViewerId) {
            return Object.assign(Object.assign({}, obj), { words: [...obj.solvedWords] });
        }
        return obj;
    });
    // Compute upcoming turn info when a round is active and no turn is currently running
    let nextTurn = null;
    const activeRound = rounds.find(r => r.roundNumber === game.currentRound && r.status === 'ACTIVE');
    const activeTurn = turns.find(t => t.status === 'ACTIVE');
    if (game.status === 'PLAYING' && activeRound && !activeTurn) {
        nextTurn = yield (0, round_service_1.computeNextTurnInfo)(gameId, activeRound._id);
    }
    return Object.assign(Object.assign({}, game.toObject()), { users,
        teams,
        teamPlayers,
        rounds, turns: sanitizedTurns, nextTurn });
});
exports.getGameState = getGameState;
const startGame = (gameId, userId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(gameId))
        throw new errors_1.HttpError(400, 'Invalid game ID');
    const game = yield Game_model_1.default.findById(gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (game.adminId.toString() !== userId)
        throw new errors_1.HttpError(403, 'Unauthorized');
    if (game.status !== 'LOBBY')
        throw new errors_1.HttpError(400, 'Game has already started');
    const teams = yield Team_model_1.default.find({ gameId });
    if (teams.length < 2) {
        throw new errors_1.HttpError(400, 'At least 2 teams are required to start the game');
    }
    const teamPlayers = yield TeamPlayer_model_1.default.find({ teamId: { $in: teams.map(t => t._id) } });
    for (const team of teams) {
        const memberCount = teamPlayers.filter(tp => tp.teamId.toString() === team._id.toString()).length;
        if (memberCount < 2) {
            throw new errors_1.HttpError(400, `Team "${team.name}" needs at least 2 players to start`);
        }
    }
    game.status = 'PLAYING';
    yield game.save();
    return game;
});
exports.startGame = startGame;
const restartGame = (gameId, userId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(gameId))
        throw new errors_1.HttpError(400, 'Invalid game ID');
    const game = yield Game_model_1.default.findById(gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (game.adminId.toString() !== userId)
        throw new errors_1.HttpError(403, 'Unauthorized');
    game.status = 'LOBBY';
    game.currentRound = 0;
    yield game.save();
    const turns = yield Turn_model_1.default.find({ gameId }).select('_id');
    const turnIds = turns.map(t => t._id);
    if (turnIds.length > 0) {
        yield Guess_model_1.default.deleteMany({ turnId: { $in: turnIds } });
    }
    yield Turn_model_1.default.deleteMany({ gameId });
    yield Round_model_1.default.deleteMany({ gameId });
    const teams = yield Team_model_1.default.find({ gameId });
    const teamIds = teams.map(t => t._id);
    yield TeamPlayer_model_1.default.deleteMany({ teamId: { $in: teamIds } });
    yield Team_model_1.default.deleteMany({ gameId });
    return game;
});
exports.restartGame = restartGame;
const joinGame = (gameIdOrCode, nickname) => __awaiter(void 0, void 0, void 0, function* () {
    const trimmedNickname = typeof nickname === 'string' ? nickname.trim() : '';
    if (!trimmedNickname) {
        throw new errors_1.HttpError(400, 'Nickname is required');
    }
    const game = yield findGameByIdOrCode(gameIdOrCode);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (game.status === 'FINISHED')
        throw new errors_1.HttpError(400, 'Game is already finished');
    const currentPlayersCount = yield User_model_1.default.countDocuments({ gameId: game._id });
    if (currentPlayersCount >= game.maxPlayers) {
        throw new errors_1.HttpError(400, 'Game is full');
    }
    // Escape regex special characters to prevent RegExp injection
    const existingUser = yield User_model_1.default.findOne({
        gameId: game._id,
        nickname: { $regex: new RegExp(`^${escapeRegex(trimmedNickname)}$`, 'i') }
    });
    if (existingUser) {
        throw new errors_1.HttpError(400, 'This nickname is already taken in this game.');
    }
    const user = new User_model_1.default({
        nickname: trimmedNickname,
        role: 'PLAYER',
        gameId: game._id
    });
    yield user.save();
    const gameState = yield (0, exports.getGameState)(game._id.toString(), user._id.toString());
    return Object.assign({ userId: user._id }, gameState);
});
exports.joinGame = joinGame;
const leaveGame = (gameId, userId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(gameId))
        throw new errors_1.HttpError(400, 'Invalid game ID');
    const game = yield Game_model_1.default.findById(gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    const user = yield User_model_1.default.findById(userId);
    if (!user || user.gameId.toString() !== gameId) {
        throw new errors_1.HttpError(404, 'User not found in this game');
    }
    const activeTurn = yield Turn_model_1.default.findOne({ gameId, status: 'ACTIVE' });
    if (activeTurn) {
        throw new errors_1.HttpError(400, 'Cannot leave while a turn is in progress. Wait for the turn to end.');
    }
    const teamsInGame = yield Team_model_1.default.find({ gameId });
    const teamIds = teamsInGame.map(t => t._id);
    const teamPlayer = yield TeamPlayer_model_1.default.findOne({ userId, teamId: { $in: teamIds } });
    const teamId = teamPlayer === null || teamPlayer === void 0 ? void 0 : teamPlayer.teamId;
    if (teamPlayer) {
        yield TeamPlayer_model_1.default.findByIdAndDelete(teamPlayer._id);
    }
    yield User_model_1.default.findByIdAndDelete(userId);
    // Transfer admin role if the admin left
    if (game.adminId.toString() === userId) {
        const nextAdmin = yield User_model_1.default.findOne({ gameId }).sort({ createdAt: 1 });
        if (nextAdmin) {
            nextAdmin.role = 'ADMIN';
            yield nextAdmin.save();
            game.adminId = nextAdmin._id;
            yield game.save();
        }
        else {
            game.status = 'FINISHED';
            yield game.save();
            return;
        }
    }
    if (teamId && game.status === 'PLAYING') {
        const remainingTeamMembers = yield TeamPlayer_model_1.default.find({ teamId });
        if (remainingTeamMembers.length < 2) {
            yield TeamPlayer_model_1.default.deleteMany({ teamId });
            yield Team_model_1.default.findByIdAndDelete(teamId);
            const remainingTeams = yield Team_model_1.default.find({ gameId });
            if (remainingTeams.length < 2) {
                game.status = 'FINISHED';
                yield game.save();
            }
            else {
                const activeRound = yield Round_model_1.default.findOne({ gameId, status: 'ACTIVE' });
                if (activeRound) {
                    yield (0, round_service_1.evaluateRoundCompletion)(gameId, activeRound._id);
                }
            }
        }
    }
});
exports.leaveGame = leaveGame;
const kickPlayer = (gameId, adminId, playerId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(gameId))
        throw new errors_1.HttpError(400, 'Invalid game ID');
    if (!playerId || !mongoose_1.default.Types.ObjectId.isValid(playerId))
        throw new errors_1.HttpError(400, 'Invalid player ID');
    const game = yield Game_model_1.default.findById(gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (game.adminId.toString() !== adminId)
        throw new errors_1.HttpError(403, 'Unauthorized');
    if (game.status === 'FINISHED')
        throw new errors_1.HttpError(400, 'Game is already finished');
    if (playerId === adminId)
        throw new errors_1.HttpError(400, 'Admin cannot kick themselves');
    const targetUser = yield User_model_1.default.findById(playerId);
    if (!targetUser || targetUser.gameId.toString() !== gameId) {
        throw new errors_1.HttpError(404, 'Player not found in this game');
    }
    // Block kick while a turn is actively running
    const activeTurn = yield Turn_model_1.default.findOne({ gameId, status: 'ACTIVE' });
    if (activeTurn) {
        throw new errors_1.HttpError(400, 'Cannot kick a player while a turn is in progress. Wait for the turn to end.');
    }
    const teamsInGame = yield Team_model_1.default.find({ gameId });
    const teamIds = teamsInGame.map(t => t._id);
    const teamPlayer = yield TeamPlayer_model_1.default.findOne({ userId: playerId, teamId: { $in: teamIds } });
    const teamId = teamPlayer === null || teamPlayer === void 0 ? void 0 : teamPlayer.teamId;
    if (teamPlayer) {
        yield TeamPlayer_model_1.default.findByIdAndDelete(teamPlayer._id);
    }
    yield User_model_1.default.findByIdAndDelete(playerId);
    // Only dissolve teams falling below 2 members once the match is in PLAYING state
    if (teamId && game.status === 'PLAYING') {
        const remainingTeamMembers = yield TeamPlayer_model_1.default.find({ teamId });
        if (remainingTeamMembers.length < 2) {
            yield TeamPlayer_model_1.default.deleteMany({ teamId });
            yield Team_model_1.default.findByIdAndDelete(teamId);
            const remainingTeams = yield Team_model_1.default.find({ gameId });
            if (remainingTeams.length < 2) {
                game.status = 'FINISHED';
                yield game.save();
            }
            else {
                const activeRound = yield Round_model_1.default.findOne({ gameId, status: 'ACTIVE' });
                if (activeRound) {
                    yield (0, round_service_1.evaluateRoundCompletion)(gameId, activeRound._id);
                }
            }
        }
    }
    const updatedGame = yield Game_model_1.default.findById(gameId);
    return {
        message: 'Player kicked successfully',
        gameStatus: (updatedGame === null || updatedGame === void 0 ? void 0 : updatedGame.status) || game.status
    };
});
exports.kickPlayer = kickPlayer;
const deleteTeam = (gameId, adminId, teamId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(gameId))
        throw new errors_1.HttpError(400, 'Invalid game ID');
    if (!teamId || !mongoose_1.default.Types.ObjectId.isValid(teamId))
        throw new errors_1.HttpError(400, 'Invalid team ID');
    const game = yield Game_model_1.default.findById(gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (game.adminId.toString() !== adminId)
        throw new errors_1.HttpError(403, 'Unauthorized');
    if (game.status === 'FINISHED')
        throw new errors_1.HttpError(400, 'Game is already finished');
    const activeTurn = yield Turn_model_1.default.findOne({ gameId, status: 'ACTIVE' });
    if (activeTurn) {
        throw new errors_1.HttpError(400, 'Cannot delete a team while a turn is in progress. Wait for the turn to end.');
    }
    const team = yield Team_model_1.default.findById(teamId);
    if (!team || team.gameId.toString() !== gameId) {
        throw new errors_1.HttpError(404, 'Team not found in this game');
    }
    yield TeamPlayer_model_1.default.deleteMany({ teamId });
    yield Team_model_1.default.findByIdAndDelete(teamId);
    const remainingTeams = yield Team_model_1.default.find({ gameId });
    if (remainingTeams.length < 2 && game.status === 'PLAYING') {
        game.status = 'FINISHED';
        yield game.save();
    }
    else if (game.status === 'PLAYING') {
        const activeRound = yield Round_model_1.default.findOne({ gameId, status: 'ACTIVE' });
        if (activeRound) {
            yield (0, round_service_1.evaluateRoundCompletion)(gameId, activeRound._id);
        }
    }
    const updatedGame = yield Game_model_1.default.findById(gameId);
    return {
        message: 'Team deleted successfully',
        gameStatus: (updatedGame === null || updatedGame === void 0 ? void 0 : updatedGame.status) || game.status
    };
});
exports.deleteTeam = deleteTeam;
