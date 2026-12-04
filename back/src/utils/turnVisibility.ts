interface TurnWordData {
    teamId: { toString(): string };
    describerId: { toString(): string };
    words: string[];
    solvedWords: string[];
}

export const turnForViewer = <T extends TurnWordData>(turn: T, viewerId?: string, viewerTeamId?: string): T => {
    const isDescriber = viewerId === turn.describerId.toString();
    const isGuesser = Boolean(viewerId && viewerTeamId === turn.teamId.toString() && !isDescriber);

    if (!viewerId || isGuesser) {
        return {
            ...turn,
            words: turn.words.filter(word => turn.solvedWords.some(solved => solved.toLowerCase() === word.toLowerCase()))
        };
    }

    return turn;
};