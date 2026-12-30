import "dotenv/config";
import express from "express";
import authRoutes from "./routes/auth.routes";
import outletsRoutes from "./routes/outlets.routes";

const app = express();
app.use(express.json());

app.get("/", (_req, res) => {
  res.status(200).json({ ok: true, service: "tableturn-solo" });
});

app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({ ok: true, service: "tableturn-solo" });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/outlets", outletsRoutes);

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});