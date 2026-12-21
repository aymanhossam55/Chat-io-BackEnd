const globalError = (err, req, res, next) => {
  if (process.env.NODE_ENV === "development") {
    sendErrorInDevelopment(err, res);
  } else {
    sendErrorInProduction(err, res);
  }
};

const sendErrorInDevelopment = (err, res) => {
  const statusCode = err.statusCode || 500;
  const status = err.status || "error";
  res.status(statusCode).json({
    status,
    message: err.message,
    error: err,
    stack: err.stack
  });
};

const sendErrorInProduction = (err, res) => {
  let statusCode = err.statusCode || 500;
  let message = err.message;

  if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors).map((item) => item.message).join(", ");
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource identifier";
  } else if (err.code === 11000) {
    statusCode = 409;
    message = "A resource with this value already exists";
  } else if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Invalid or expired authentication token";
  }

  const status = statusCode >= 400 && statusCode < 500 ? "fail" : "error";
  res.status(statusCode).json({
    status,
    message
  });
};

module.exports = globalError;
