import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import routes from "./routes.js";
import superAdminRoutes from "./superAdminRoutes.js";
dotenv.config();
const app = express();
const allowedOrigins = [
  "https://tabletap-green.vercel.app",
  "http://localhost:5173",
  "http://localhost:5174"
];
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());
app.use("/uploads", express.static("uploads"));
app.use("/api", routes);
app.use("/api/super-admin", superAdminRoutes);
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`TableTap backend running at http://localhost:${port}`));
