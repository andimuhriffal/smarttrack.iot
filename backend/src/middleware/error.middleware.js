function notFoundHandler(req, res) {
    return res.status(404).json({
        success: false,
        message: `Route ${req.method} ${req.originalUrl} not found.`
    });
}

function errorHandler(err, req, res, next) {
    console.error(err);

    const statusCode = err.statusCode || 500;

    return res.status(statusCode).json({
        success: false,
        message: err.message || 'Internal server error.'
    });
}

module.exports = {
    notFoundHandler,
    errorHandler
};