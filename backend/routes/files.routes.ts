import { Router } from 'express';
import multer from 'multer';
import { requireStaff } from '../middleware/auth.js';
import { listProductFiles, saveProductFile } from '../services/storageService.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => callback(null, file.mimetype.startsWith('image/')),
});

router.get('/products/:productId', async (req, res, next) => {
  try { res.json({ success: true, data: await listProductFiles(req.params.productId) }); } catch (error) { next(error); }
});

router.post('/products/:productId', requireStaff, upload.array('images', 12), async (req, res, next) => {
  try {
    const files = (req.files as Express.Multer.File[] || []);
    if (!files.length) return res.status(400).json({ success: false, error: 'At least one image is required' });
    const records = await Promise.all(files.map((file) => saveProductFile(req.params.productId, file)));
    res.status(201).json({ success: true, data: records });
  } catch (error) { next(error); }
});

export default router;