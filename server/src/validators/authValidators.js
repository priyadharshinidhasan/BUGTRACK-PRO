const { z, str } = require('./common');

const password = z.string({ required_error: 'Password is required' }).min(8, 'Password must be at least 8 characters').max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter').regex(/\d/, 'Password must contain a number');
const email = z.string({ required_error: 'Email is required' }).trim().toLowerCase().email('Enter a valid email address').max(160);

module.exports = {
  password, email,
  register: z.object({ body: z.object({ name: str(2, 80, 'Name'), email, password, organizationName: z.string().trim().min(2).max(120).optional() }) }).shape.body,
  login: z.object({ email, password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required').max(128), remember: z.boolean().optional() }),
  forgot: z.object({ email }),
  reset: z.object({ token: z.string().min(20).max(200), password }),
  changePassword: z.object({ currentPassword: z.string().min(1, 'Current password is required').max(128), newPassword: password }),
  profile: z.object({
    name: str(2, 80, 'Name').optional(),
    avatar: z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\//.test(v), 'Avatar must be an http(s) URL').optional(),
    notificationPrefs: z.record(z.boolean()).optional(),
  }),
};
