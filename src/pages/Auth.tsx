import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../AppContext';
import { LogIn, UserPlus, Mail, Lock, User as UserIcon } from 'lucide-react';
import { toast } from 'sonner';

const loginSchema = z.object({
  email: z.string().email('Geçersiz e-posta adresi'),
  password: z.string().min(6, 'Şifre en az 6 karakter olmalıdır'),
});

const registerSchema = loginSchema.extend({
  name: z.string().min(2, 'İsim en az 2 karakter olmalıdır'),
  role: z.enum(['user', 'restaurant', 'courier', 'admin']),
  business_type: z.enum(['restaurant', 'market']).optional(),
});

const Auth: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const { setUser } = useAppContext();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<any>({
    resolver: zodResolver(isLogin ? loginSchema : registerSchema),
  });

  const onSubmit = async (data: any) => {
    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Kimlik doğrulama başarısız');
      }

      const result = await res.json();
      localStorage.setItem('token', result.token);
      setUser(result.user);
      
      toast.success(isLogin ? 'Tekrar hoş geldiniz!' : 'Hesabınız başarıyla oluşturuldu!');
      
      if (result.user.role === 'admin') navigate('/admin');
      else if (result.user.role === 'restaurant') navigate('/restaurant-panel');
      else if (result.user.role === 'courier') navigate('/courier-panel');
      else navigate('/');
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center bg-gray-50 px-6 py-8 md:py-12">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-white shadow-xl shadow-primary/20">
            {isLogin ? <LogIn size={32} /> : <UserPlus size={32} />}
          </div>
          <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
            {isLogin ? 'Tekrar Hoş Geldiniz' : 'Hesap Oluştur'}
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            {isLogin ? 'Hesabınıza giriş yapın' : 'Uygulamaya katılın ve siparişe başlayın'}
          </p>
        </div>

        <motion.div
          layout
          className="mt-8 rounded-3xl bg-white p-8 shadow-xl ring-1 ring-gray-100"
        >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {!isLogin && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Ad Soyad
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                      {...register('name')}
                      className="w-full rounded-xl border-gray-200 bg-gray-50 py-3 pl-10 pr-4 text-sm outline-none ring-primary focus:ring-2"
                      placeholder="Adınız ve soyadınız"
                    />
                  </div>
                  {errors.name && <p className="text-xs text-red-500">{errors.name.message as string}</p>}
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Rol
                  </label>
                  <select
                    {...register('role')}
                    className="w-full rounded-xl border-gray-200 bg-gray-50 py-3 px-4 text-sm outline-none ring-primary focus:ring-2"
                  >
                    <option value="user">Müşteri</option>
                    <option value="restaurant">İşletme Sahibi (Restoran/Market)</option>
                    <option value="courier">Kurye</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    İşletme Türü
                  </label>
                  <select
                    {...register('business_type')}
                    className="w-full rounded-xl border-gray-200 bg-gray-50 py-3 px-4 text-sm outline-none ring-primary focus:ring-2"
                  >
                    <option value="restaurant">Restoran</option>
                    <option value="market">Market</option>
                  </select>
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                E-posta Adresi
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  {...register('email')}
                  className="w-full rounded-xl border-gray-200 bg-gray-50 py-3 pl-10 pr-4 text-sm outline-none ring-primary focus:ring-2"
                  placeholder="ornek@eposta.com"
                />
              </div>
              {errors.email && <p className="text-xs text-red-500">{errors.email.message as string}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Şifre
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="password"
                  {...register('password')}
                  className="w-full rounded-xl border-gray-200 bg-gray-50 py-3 pl-10 pr-4 text-sm outline-none ring-primary focus:ring-2"
                  placeholder="••••••••"
                />
              </div>
              {errors.password && <p className="text-xs text-red-500">{errors.password.message as string}</p>}
            </div>

            <button
              disabled={isSubmitting}
              type="submit"
              className="w-full rounded-xl bg-primary py-4 text-sm font-bold text-white shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 active:scale-[0.98] disabled:opacity-70"
            >
              {isSubmitting ? 'İşleniyor...' : isLogin ? 'Giriş Yap' : 'Kayıt Ol'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => setIsLogin(!isLogin)}
              className="text-sm font-bold text-primary hover:underline"
            >
              {isLogin ? "Hesabınız yok mu? Kayıt Olun" : 'Zaten hesabınız var mı? Giriş Yapın'}
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Auth;
