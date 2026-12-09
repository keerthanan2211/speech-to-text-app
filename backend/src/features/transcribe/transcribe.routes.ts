import { Router } from 'express';
import multer from 'multer';
import { asyncHandler } from '../../utils/asyncHandler';
import { requireAuth } from '../../middleware/auth';
import { ApiError } from '../../utils/ApiError';
import { env } from '../../config/env';
import { transcribeWithWhisper } from './whisper.service';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

router.post(
  '/whisper',
  requireAuth,
  upload.single('audio'),
  asyncHandler(async (req, res) => {
    if (!env.enableWhisper) {
      throw new ApiError(503, 'Whisper transcription is disabled on this deployment (ENABLE_WHISPER=false)');
    }
    if (!req.file) {
      throw ApiError.badRequest('Missing "audio" file in form data');
    }

    const text = await transcribeWithWhisper(req.file.buffer, req.file.mimetype);
    res.json({ text });
  }),
);

export default router;
