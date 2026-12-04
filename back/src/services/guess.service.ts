import Guess from '../models/Guess.model';
import Turn from '../models/Turn.model';
import Team from '../models/Team.model';

export const submitGuess = async (turnId: string, userId: string, input: string) => {
    const turn = await Turn.findById(turnId);
    if (!turn) throw new Error('Turn not found');
    if (turn.status !== 'ACTIVE') throw new Error('Turn is not active');

    const deadline = turn.startTime.getTime() + turn.duration * 1000;
    if (Date.now() >= deadline) {
        const { endTurn } = await import('./round.service');
        await endTurn(turnId);
        throw new Error('Turn has ended');
    }

    const Game = (await import('../models/Game.model')).default;
    const game = await Game.findById(turn.gameId);
    if (game && game.status === 'FINISHED') throw new Error('Game is finished');

    // Check if user is the describer? Usually describer describes, teammates guess.
    // Allow describer to submit if they use buttons to mark as correct.
    // Removed restriction to allow describer to mark words as solved.


    // Validations logic
    const normalizedInput = input.trim().toLowerCase();
    const normalizedWords = turn.words.map(w => w.toLowerCase());

    let points = 0;

    if (normalizedWords.includes(normalizedInput)) {
        // Correct guess
        // Check if already solved
        const alreadySolved = turn.solvedWords.map(w => w.toLowerCase()).includes(normalizedInput);
        if (alreadySolved) {
            throw new Error('Word already solved');
        }

        points = 1; // 1 point per word? Defaulting to 1.

        turn.solvedWords.push(turn.words.find(w => w.toLowerCase() === normalizedInput) as string); // Push original casing
        await turn.save();

        // Update Team Score
        await Team.findByIdAndUpdate(turn.teamId, { $inc: { score: points } });

        // Check if all words solved?
        if (turn.solvedWords.length === turn.words.length) {
            const { endTurn } = await import('./round.service');
            await endTurn(turnId);
        }
    }

    const guess = new Guess({
        turnId,
        userId,
        input,
        points
    });
    await guess.save();

    return { guess, turn };
};
