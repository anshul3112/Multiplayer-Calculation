export const notFoundHandler = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (err, req, res, next) => {
  const status = err.statusCode || err.status || 500;
  const isOperational = status < 500;
  const message = err.message || "Internal server error";

  console.error("\n[API_ERROR]");
  console.error("method:", req.method);
  console.error("url:", req.originalUrl);
  console.error("status:", status);
  console.error("message:", message);
  console.error("params:", req.params);
  console.error("query:", req.query);
  console.error("body:", req.body);
  if (err.stack) {
    console.error("stack:", err.stack);
  }

  res.status(status).json({
    success: false,
    message: isOperational ? message : "Internal server error",
    error: {
      code: status,
    },
  });
};
