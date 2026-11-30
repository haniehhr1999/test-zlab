export type AmrPartInfo = {
  id: string;
  title: string;
  description: string;
};

export const AMR_PARTS: AmrPartInfo[] = [
  {
    id: "Top_Tray",
    title: "سینی حمل بار",
    description: "سینی بالایی برای حمل تا ۴۵ کیلوگرم بار بین ایستگاه‌ها",
  },
  {
    id: "Chassis",
    title: "شاسی",
    description: "قاب فلزی اصلی، ریل‌ها و پایه‌های سینی",
  },
  {
    id: "Battery_Pack",
    title: "پک باتری",
    description: "منبع تغذیه داخلی برای حرکت و سنسورها",
  },
  {
    id: "Main_Control_PCB",
    title: "برد کنترل اصلی",
    description: "برد اصلی با ESP32، کانکتورها و مسیرهای قدرت",
  },
  {
    id: "ESP32",
    title: "ماژول ESP32",
    description: "واحد پردازش و ارتباط بی‌سیم روی برد کنترل",
  },
  {
    id: "Sensor_Brace",
    title: "براکت سنسور",
    description: "مهارصلیبی نگه‌دارنده دو واحد LiDAR",
  },
  {
    id: "LiDAR_",
    title: "LiDAR",
    description: "اسکنر لیزری برای نقشه‌برداری و ناوبری SLAM",
  },
  {
    id: "Distance_Sensor_",
    title: "سنسور فاصله",
    description: "یکی از ۱۲ سنسور جلوگیری از برخورد اطراف ربات",
  },
  {
    id: "Drive_Wheel",
    title: "چرخ محرک",
    description: "چرخ دیفرانسیلی با موتور الکتریکی",
  },
  {
    id: "Drive_Motor_",
    title: "موتور محرک",
    description: "موتور الکتریکی انتقال قدرت به چرخ",
  },
  {
    id: "Caster",
    title: "چرخ هرزگرد",
    description: "چرخ‌های گوشه‌ای برای پایداری و چرخش نرم",
  },
  {
    id: "Emergency_Stop",
    title: "توقف اضطراری",
    description: "دکمه قرمز ایمنی برای توقف فوری ربات",
  },
];

export function resolveAmrPart(
  object: { name?: string; parent: unknown },
): AmrPartInfo | null {
  const sorted = [...AMR_PARTS].sort((a, b) => b.id.length - a.id.length);
  let current: { name?: string; parent: unknown } | null = object;
  while (current) {
    const name = current.name;
    if (name) {
      for (const part of sorted) {
        if (name === part.id || name.startsWith(part.id)) return part;
      }
    }
    current = current.parent as { name?: string; parent: unknown } | null;
  }
  return null;
}
