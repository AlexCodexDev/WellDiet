import { verifyToken } from "../utils/jwt.js";

export const authenticate = (req, res, next) => {
    try {
        const token = req.cookies?.token;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Please login first."
            });
        }

        const decoded = verifyToken(token);

        const userId =
            decoded.id ??
            decoded.userId ??
            decoded.user_id ??
            decoded.sub;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "User ID not found in token."
            });
        }

        req.user = {
            ...decoded,
            id: userId
        }

        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Token not valid or expired."
        });
    }
}