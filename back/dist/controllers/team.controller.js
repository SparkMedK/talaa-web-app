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
exports.removePlayer = exports.assignPlayer = exports.createTeams = void 0;
const teamService = __importStar(require("../services/team.service"));
const errors_1 = require("../utils/errors");
const createTeams = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const adminId = req.user._id;
        const { name, names } = req.body;
        let teamNames;
        if (name && typeof name === 'string') {
            teamNames = [name];
        }
        else if (names && Array.isArray(names)) {
            teamNames = names;
        }
        else {
            res.status(400).json({ message: 'Either "name" (string) or "names" (array) is required' });
            return;
        }
        const result = yield teamService.createTeams(req.params.gameId, adminId.toString(), teamNames);
        if (name && typeof name === 'string') {
            res.status(201).json(result[0]);
        }
        else {
            res.status(201).json(result);
        }
    }
    catch (error) {
        (0, errors_1.handleControllerError)(res, error, 400);
    }
});
exports.createTeams = createTeams;
const assignPlayer = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const adminId = req.user._id.toString();
        const { userId } = req.body;
        const result = yield teamService.assignPlayer(req.params.teamId, adminId, userId);
        res.json(result);
    }
    catch (error) {
        (0, errors_1.handleControllerError)(res, error, 400);
    }
});
exports.assignPlayer = assignPlayer;
const removePlayer = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const adminId = req.user._id.toString();
        const { userId } = req.body;
        yield teamService.removePlayer(req.params.teamId, adminId, userId);
        res.status(204).send();
    }
    catch (error) {
        (0, errors_1.handleControllerError)(res, error, 400);
    }
});
exports.removePlayer = removePlayer;
