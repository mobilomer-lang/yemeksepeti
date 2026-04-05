import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAppContext } from '../AppContext';
import { Button } from '../components/ui/button';
import { toast } from 'sonner';

const CUISINES = [
  { id: 'Burger', name: 'Burger', icon: '🍔' },
  { id: 'Pizza', name: 'Pizza', icon: '🍕' },
  { id: 'Kebap', name: 'Kebap', icon: '🥙' },
  { id: 'Döner', name: 'Döner', icon: '🌯' },
  { id: 'Tatlı', name: 'Tatlı', icon: '🍰' },
  { id: 'Ev Yemekleri', name: 'Ev Yemekleri', icon: '🍲' },
  { id: 'Çiğ Köfte', name: 'Çiğ Köfte', icon: '🌶️' },
  { id: 'Kahvaltı', name: 'Kahvaltı', icon: '🍳' },
];

export default function Onboarding() {
  const [selected, setSelected] = useState<string[]>([]);
  const [step, setStep] = useState(1);
  const { user, token } = useAppContext();
  const navigate = useNavigate();

  const toggleCuisine = (id: string) => {
    setSelected(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleComplete = async () => {
    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ favoriteCuisines: selected })
      });
      if (res.ok) {
        toast.success('Tercihleriniz kaydedildi!');
        navigate('/');
      }
    } catch (e) {
      toast.error('Bir hata oluştu');
    }
  };

  const requestPermissions = async () => {
    try {
      // Notification permission
      if ('Notification' in window) {
        await Notification.requestPermission();
      }
      // Geolocation permission
      navigator.geolocation.getCurrentPosition(() => {}, () => {});
      setStep(2);
    } catch (e) {
      setStep(2);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-3xl shadow-xl p-8"
      >
        {step === 1 ? (
          <div className="text-center space-y-6">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto text-4xl">
              🔔
            </div>
            <h1 className="text-2xl font-bold">Hoş Geldiniz!</h1>
            <p className="text-gray-500">
              Size en iyi deneyimi sunabilmemiz için konum ve bildirim izinlerine ihtiyacımız var.
            </p>
            <Button onClick={requestPermissions} className="w-full h-12 rounded-xl text-lg">
              İzinleri Ver ve Devam Et
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold">Favori Lezzetlerinizi Seçin</h1>
              <p className="text-gray-500">Size özel öneriler sunmamıza yardımcı olun.</p>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              {CUISINES.map((cuisine) => (
                <button
                  key={cuisine.id}
                  onClick={() => toggleCuisine(cuisine.id)}
                  className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${
                    selected.includes(cuisine.id)
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-100 hover:border-primary/30'
                  }`}
                >
                  <span className="text-3xl">{cuisine.icon}</span>
                  <span className="font-medium text-sm">{cuisine.name}</span>
                </button>
              ))}
            </div>

            <Button 
              onClick={handleComplete} 
              disabled={selected.length === 0}
              className="w-full h-12 rounded-xl text-lg"
            >
              Başlayalım!
            </Button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
