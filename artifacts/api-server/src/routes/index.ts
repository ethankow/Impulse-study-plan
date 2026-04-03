import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import moodsRouter from "./moods";
import tasksRouter from "./tasks";
import habitsRouter from "./habits";
import chatRouter from "./chat";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(usersRouter);
router.use(moodsRouter);
router.use(tasksRouter);
router.use(habitsRouter);
router.use(chatRouter);
router.use(dashboardRouter);

export default router;
