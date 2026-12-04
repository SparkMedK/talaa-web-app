"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleControllerError = exports.HttpError = void 0;
class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
        this.name = 'HttpError';
    }
}
exports.HttpError = HttpError;
const handleControllerError = (res, error, defaultStatus = 400) => {
    if (error instanceof HttpError) {
        res.status(error.status).json({ message: error.message });
        return;
    }
    res.status(defaultStatus).json({ message: error.message || 'Unexpected error' });
};
exports.handleControllerError = handleControllerError;
