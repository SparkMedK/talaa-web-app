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
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteTeam = exports.kickPlayer = exports.leaveGame = exports.joinGame = exports.restartGame = exports.startGame = exports.getGame = exports.createGame = void 0;
const gameService = __importStar(require("../services/game.service"));
const errors_1 = require("../utils/errors");
const createGame = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { nickname, maxPlayers, language } = req.body;
        const result = yield gameService.createGame({ nickname, maxPlayers, language });
        res.status(201).json(result);
    }
    catch (error) {
        (0, errors_1.handleControllerError)(res, error, 500);
    }
});
exports.createGame = createGame;
const getGame = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const rawViewerId = req.headers['x-user-id'];
        const viewerUserId = Array.isArray(rawViewerId) ? rawViewerId[0] : rawViewerId;
        const result = yield gameService.getGameState(req.params.gameId, viewerUserId);
        res.json(result);
    }
    catch (error) {
        (0, errors_1.handleControllerError)(res, error, 404);
    }
});
exports.getGame = getGame;
const startGame = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const userId = req.user._id.toString();
        const result = yield gameService.startGame(req.params.gameId, userId);
        res.json(result);
    }
    catch (error) {
        (0, errors_1.handleControllerError)(res, error, 400);
    }
});
exports.startGame = startGame;
const restartGame = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const userId = req.user._id.toString();
        const result = yield gameService.restartGame(req.params.gameId, userId);
        res.json(result);
    }
    catch (error) {
        (0, errors_1.handleControllerError)(res, error, 400);
    }
});
exports.restartGame = restartGame;
const joinGame = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { nickname } = req.body;
        const result = yield gameService.joinGame(req.params.gameId, nickname);
        res.status(201).json(result);
    }
    catch (error) {
        (0, errors_1.handleControllerError)(res, error, 400);
    }
});
exports.joinGame = joinGame;
const leaveGame = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const userId = req.user._id.toString();
        yield gameService.leaveGame(req.params.gameId, userId);
        res.status(204).send();
    }
    catch (error) {
        (0, errors_1.handleControllerError)(res, error, 400);
    }
});
exports.leaveGame = leaveGame;
const kickPlayer = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const adminId = req.user._id.toString();
        const { playerId } = req.body;
        const result = yield gameService.kickPlayer(req.params.gameId, adminId, playerId);
        res.json(result);
    }
    catch (error) {
        (0, errors_1.handleControllerError)(res, error, 400);
    }
});
exports.kickPlayer = kickPlayer;
const deleteTeam = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const adminId = req.user._id.toString();
        const { teamId } = req.body;
        const result = yield gameService.deleteTeam(req.params.gameId, adminId, teamId);
        res.json(result);
    }
    catch (error) {
        (0, errors_1.handleControllerError)(res, error, 400);
    }
});
exports.deleteTeam = deleteTeam;
