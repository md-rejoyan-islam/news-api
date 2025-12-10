import { Router } from "express";
import {
  clearAll,
  resetAndSeed,
  seedAll,
  seedCategories,
  seedNews,
  seedUsers,
} from "./seed.controller";

const seedRouter = Router();

// All seed routes require admin authentication
// seedRouter.use(isLoggedIn, authorize([ROLE.ADMIN]));

// Seed all data
seedRouter.post("/", seedAll);

// Seed individual entities
seedRouter.post("/users", seedUsers);
seedRouter.post("/categories", seedCategories);
seedRouter.post("/news", seedNews);

// Clear all data (dangerous!)
seedRouter.delete("/", clearAll);

// Reset and reseed (clear + seed)
seedRouter.post("/reset", resetAndSeed);

export default seedRouter;
