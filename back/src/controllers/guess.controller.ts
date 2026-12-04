import { Request, Response } from 'express';
import * as guessService from '../services/guess.service';
import { AuthRequest } from '../middlewares/auth.middleware';
import TeamPlayer from '../models/TeamPlayer.model';
import { turnForViewer } from '../utils/turnVisibility';

export const submitGuess = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user._id.toString();
        const { input } = req.body;
        if (!input) {
            res.status(400).json({ message: 'Input is required' });
            return;
        }
        const result = await guessService.submitGuess(req.params.turnId as string, userId, input);
        const teamPlayer = await TeamPlayer.findOne({ userId, teamId: result.turn.teamId });
        const visibleTurn = turnForViewer(
            result.turn.toObject(),
            userId,
            teamPlayer?.teamId.toString()
        );
        res.status(201).json({ ...result, turn: visibleTurn });
    } catch (error) {
        res.status(400).json({ message: (error as Error).message });
    }
};
