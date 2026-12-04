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
exports.removePlayer = exports.assignPlayer = exports.createTeams = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const Team_model_1 = __importDefault(require("../models/Team.model"));
const TeamPlayer_model_1 = __importDefault(require("../models/TeamPlayer.model"));
const Game_model_1 = __importDefault(require("../models/Game.model"));
const User_model_1 = __importDefault(require("../models/User.model"));
const Turn_model_1 = __importDefault(require("../models/Turn.model"));
const errors_1 = require("../utils/errors");
const createTeams = (gameId, adminId, names) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(gameId))
        throw new errors_1.HttpError(400, 'Invalid game ID');
    const game = yield Game_model_1.default.findById(gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (game.adminId.toString() !== adminId)
        throw new errors_1.HttpError(403, 'Unauthorized');
    if (game.status === 'FINISHED')
        throw new errors_1.HttpError(400, 'Game is already finished');
    const trimmedNames = names.map(n => (typeof n === 'string' ? n.trim() : ''));
    if (trimmedNames.length === 0 || trimmedNames.some(n => !n)) {
        throw new errors_1.HttpError(400, 'Team name cannot be empty');
    }
    // Check for duplicates in the input names array (case-insensitive)
    const normalizedInputNames = trimmedNames.map(n => n.toLowerCase());
    const uniqueInputNames = new Set(normalizedInputNames);
    if (uniqueInputNames.size !== trimmedNames.length) {
        throw new errors_1.HttpError(400, 'Duplicate team names in input');
    }
    // Check against existing teams in the game
    const existingTeams = yield Team_model_1.default.find({ gameId });
    const existingNames = existingTeams.map(t => t.name.toLowerCase());
    const duplicates = trimmedNames.filter(n => existingNames.includes(n.toLowerCase()));
    if (duplicates.length > 0) {
        throw new errors_1.HttpError(400, 'Team name already exists. Please choose another name.');
    }
    // Use max existing order + 1 so deleting a team never causes duplicate order numbers
    const maxOrder = existingTeams.reduce((max, t) => Math.max(max, t.order), -1);
    const teams = [];
    for (let i = 0; i < trimmedNames.length; i++) {
        const order = maxOrder + 1 + i;
        const team = new Team_model_1.default({
            gameId,
            name: trimmedNames[i],
            order
        });
        yield team.save();
        teams.push(team);
    }
    return teams;
});
exports.createTeams = createTeams;
const assignPlayer = (teamId, adminId, playerId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(teamId))
        throw new errors_1.HttpError(400, 'Invalid team ID');
    if (!playerId || !mongoose_1.default.Types.ObjectId.isValid(playerId))
        throw new errors_1.HttpError(400, 'Invalid user ID');
    const team = yield Team_model_1.default.findById(teamId);
    if (!team)
        throw new errors_1.HttpError(404, 'Team not found');
    const game = yield Game_model_1.default.findById(team.gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (game.adminId.toString() !== adminId)
        throw new errors_1.HttpError(403, 'Unauthorized');
    if (game.status === 'FINISHED')
        throw new errors_1.HttpError(400, 'Game is already finished');
    const activeTurn = yield Turn_model_1.default.findOne({ gameId: game._id, status: 'ACTIVE' });
    if (activeTurn)
        throw new errors_1.HttpError(400, 'Cannot move players while a turn is in progress');
    const user = yield User_model_1.default.findById(playerId);
    if (!user || user.gameId.toString() !== game._id.toString()) {
        throw new errors_1.HttpError(404, 'User not found in this game');
    }
    // Remove player from any existing team in this game first
    const teamsInGame = yield Team_model_1.default.find({ gameId: game._id });
    const teamIds = teamsInGame.map(t => t._id);
    yield TeamPlayer_model_1.default.deleteMany({ userId: playerId, teamId: { $in: teamIds } });
    const teamPlayer = new TeamPlayer_model_1.default({
        teamId,
        userId: playerId
    });
    yield teamPlayer.save();
    return teamPlayer;
});
exports.assignPlayer = assignPlayer;
const removePlayer = (teamId, adminId, playerId) => __awaiter(void 0, void 0, void 0, function* () {
    if (!mongoose_1.default.Types.ObjectId.isValid(teamId))
        throw new errors_1.HttpError(400, 'Invalid team ID');
    if (!playerId || !mongoose_1.default.Types.ObjectId.isValid(playerId))
        throw new errors_1.HttpError(400, 'Invalid user ID');
    const team = yield Team_model_1.default.findById(teamId);
    if (!team)
        throw new errors_1.HttpError(404, 'Team not found');
    const game = yield Game_model_1.default.findById(team.gameId);
    if (!game)
        throw new errors_1.HttpError(404, 'Game not found');
    if (game.adminId.toString() !== adminId)
        throw new errors_1.HttpError(403, 'Unauthorized');
    if (game.status === 'FINISHED')
        throw new errors_1.HttpError(400, 'Game is already finished');
    const activeTurn = yield Turn_model_1.default.findOne({ gameId: game._id, status: 'ACTIVE' });
    if (activeTurn)
        throw new errors_1.HttpError(400, 'Cannot remove players while a turn is in progress');
    if (game.status === 'PLAYING') {
        const memberCount = yield TeamPlayer_model_1.default.countDocuments({ teamId });
        if (memberCount <= 2) {
            throw new errors_1.HttpError(400, 'Cannot leave an active team with fewer than 2 players during a match');
        }
    }
    const removed = yield TeamPlayer_model_1.default.findOneAndDelete({ teamId, userId: playerId });
    if (!removed)
        throw new errors_1.HttpError(404, 'Player is not assigned to this team');
    return removed;
});
exports.removePlayer = removePlayer;
