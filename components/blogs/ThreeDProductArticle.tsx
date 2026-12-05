import Link from "next/link";
import type { ReactNode } from "react";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-8">
      <h2 className="border-b border-white/10 pb-3 text-xl font-semibold text-white">
        {title}
      </h2>
      <div className="mt-5 space-y-4 text-[15px] leading-8 text-slate-300">
        {children}
      </div>
    </section>
  );
}

function FeatureCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <h3 className="text-sm font-semibold text-[#ffb07a]">{title}</h3>
      <p className="mt-2 text-sm leading-7 text-slate-400">{description}</p>
    </div>
  );
}

function CodeBlock({ children }: { children: string }) {
  return (
    <pre
      dir="ltr"
      className="overflow-x-auto rounded-xl border border-white/10 bg-[#080d14] p-4 text-left text-[12px] leading-6 text-sky-100/90"
    >
      <code>{children}</code>
    </pre>
  );
}

const TOC = [
  { id: "intro", label: "طراحی سه‌بعدی در وب چیست؟" },
  { id: "glb", label: "فایل GLB چیست؟" },
  { id: "libraries", label: "کتابخانه‌ها و نقش‌شان" },
  { id: "pipeline", label: "از مدل تا صفحه محصول" },
  { id: "features", label: "قابلیت‌های رایج" },
  { id: "example", label: "مثال: ربات AMR" },
];

export function ThreeDProductArticle() {
  return (
    <article className="space-y-12">
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <time>۱۴۰۴/۰۹/۱۴</time>
        <span aria-hidden>·</span>
        <span>۷ دقیقه مطالعه</span>
      </div>

      <p className="text-base leading-8 text-slate-300">
        طراحی سه‌بعدی محصول در وب یعنی به‌جای عکس ثابت، یک مدل واقعی داخل مرورگر
        نشان بدهید که کاربر بتواند بچرخاند، زوم کند، قطعات را ببیند و حتی انیمیشن
        باز شدن لایه‌ها را تجربه کند. این مقاله به‌صورت کلی توضیح می‌دهد این کار
        با چه فرمت فایلی و چه کتابخانه‌هایی انجام می‌شود؛ در انتها هم یک مثال
        واقعی از پروژه می‌آید.
      </p>

      <nav className="rounded-2xl border border-white/10 bg-[#121820]/70 p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#f27121]">
          فهرست مطالب
        </p>
        <ol className="mt-4 space-y-2 text-sm text-slate-300">
          {TOC.map((item, index) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className="transition hover:text-[#ffb07a]"
              >
                {index + 1}. {item.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <Section id="intro" title="طراحی سه‌بعدی محصول در وب چیست؟">
        <p>
          در کاتالوگ‌های کلاسیک، محصول با چند عکس و ویدیو معرفی می‌شود. در نسخه
          تعاملی، همان محصول به‌صورت یک صحنه سه‌بعدی لود می‌شود: نور دارد، سایه
          دارد، دوربین قابل کنترل است و قطعات می‌توانند جداگانه شناخته شوند.
        </p>
        <p>
          برای رسیدن به این تجربه معمولاً دو لایه جدا دارید:{" "}
          <strong className="font-medium text-white">دارایی سه‌بعدی</strong>{" "}
          (مدل، تکسچر، نام قطعات) و{" "}
          <strong className="font-medium text-white">منطق تعامل</strong>{" "}
          (چرخش، Explode، هاور، دکمه‌های UI). دارایی معمولاً در فایل مدل ذخیره
          می‌شود؛ منطق در کد فرانت‌اند نوشته می‌شود.
        </p>
      </Section>

      <Section id="glb" title="فایل GLB چیست و به چه کار می‌آید؟">
        <p>
          <strong className="font-medium text-white">GLB</strong> نسخه باینری
          فرمت{" "}
          <strong className="font-medium text-white">glTF</strong> است؛ یک
          استاندارد باز برای انتقال مدل‌های سه‌بعدی در وب و اپلیکیشن‌ها. به‌زبان
          ساده، GLB مثل یک «بسته‌بندی آماده» از مدل است که داخلش هندسه (مش)،
          متریال، تکسچر، اسکلت/انیمیشن و سلسله‌مراتب قطعات را یکجا حمل می‌کند.
        </p>
        <p>چرا برای محصول دیجیتال مناسب است؟</p>
        <ul className="list-disc space-y-2 pr-5 marker:text-[#f27121]">
          <li>
            یک فایل واحد است؛ نیازی نیست مش و تکسچرها را جداگانه مدیریت کنید
          </li>
          <li>حجم نسبتاً بهینه دارد و برای لود در مرورگر طراحی شده</li>
          <li>
            سلسله‌مراتب نام‌دار دارد؛ می‌توانید بعداً روی{" "}
            <code className="text-sky-200">Battery_Pack</code> یا{" "}
            <code className="text-sky-200">Helmet_Shell</code> کلیک/هاور کنید
          </li>
          <li>
            از ابزارهایی مثل Blender، Maya و اکثر موتورهای بازی/وب پشتیبانی
            می‌شود
          </li>
        </ul>
        <p>
          نسخه متنی همین استاندارد معمولاً با پسوند{" "}
          <code className="text-sky-200">.gltf</code> ذخیره می‌شود و تکسچرها را
          جدا می‌گذارد؛{" "}
          <code className="text-sky-200">.glb</code> همان محتوا را فشرده و
          یکپارچه می‌کند و برای وب رایج‌تر است.
        </p>
        <p>
          مهم: خود GLB فقط «داده‌ی مدل» است. برای نمایش و تعامل، باید با یک
          موتور رندر سه‌بعدی خوانده شود. در اکوسیستم وب، پرکاربردترین انتخاب{" "}
          <strong className="font-medium text-white">Three.js</strong> است و روی
          آن لایه‌های React مثل Fiber و Drei سوار می‌شوند.
        </p>
      </Section>

      <Section id="libraries" title="کتابخانه‌ها و نقش‌شان">
        <p>
          ترکیب رایج برای نمایش محصول سه‌بعدی در اپ React این است:
        </p>
        <div className="grid gap-3">
          <FeatureCard
            title="Three.js"
            description="موتور WebGL. صحنه، دوربین، نور، مش و متریال را مدیریت می‌کند. GLB در نهایت به آبجکت‌های Three تبدیل می‌شود تا روی GPU رندر شود."
          />
          <FeatureCard
            title="React Three Fiber"
            description="پل React به Three.js. به‌جای ساخت دستی scene graph، همان صحنه را با JSX و هوک‌هایی مثل useFrame کنترل می‌کنید؛ مناسب UI محصول و stateهای تعامل."
          />
          <FeatureCard
            title="@react-three/drei"
            description="جعبه ابزار کمکی روی Fiber. مهم‌ترین بخش برای GLB همین‌جاست: هوک useGLTF مدل را لود و کش می‌کند. OrbitControls، Environment و سایه‌ها هم از همین پکیج می‌آیند."
          />
        </div>
        <p>
          پس مسیر کوتاه این است:{" "}
          <strong className="font-medium text-white">
            فایل GLB → لود با Drei/Three → رندر با Fiber → تعامل در React
          </strong>
          .
        </p>
        <CodeBlock>{`npm install three @react-three/fiber @react-three/drei`}</CodeBlock>
        <p>نمونه خیلی ساده از لود مدل:</p>
        <CodeBlock>{`import { Canvas } from "@react-three/fiber";
import { useGLTF, OrbitControls, Environment } from "@react-three/drei";

function Model() {
  const { scene } = useGLTF("/models/product.glb");
  return <primitive object={scene} />;
}

export function Viewer() {
  return (
    <Canvas camera={{ position: [1, 0.8, 1.2], fov: 35 }}>
      <Environment preset="city" />
      <OrbitControls />
      <Model />
    </Canvas>
  );
}`}</CodeBlock>
      </Section>

      <Section id="pipeline" title="از مدل تا صفحه محصول">
        <ol className="list-decimal space-y-3 pr-5 marker:text-[#f27121]">
          <li>
            محصول در نرم‌افزار سه‌بعدی مدل‌سازی و متریال‌گذاری می‌شود.
          </li>
          <li>
            قطعات مهم نام‌گذاری پایدار می‌گیرند تا بعداً در کد قابل ارجاع باشند.
          </li>
          <li>
            خروجی به‌صورت{" "}
            <code className="text-sky-200">.glb</code> اکسپورت و در پوشه استاتیک
            وب قرار می‌گیرد.
          </li>
          <li>
            در فرانت‌اند، مدل با{" "}
            <code className="text-sky-200">useGLTF</code> لود می‌شود و داخل{" "}
            <code className="text-sky-200">Canvas</code> نمایش داده می‌شود.
          </li>
          <li>
            متادیتای محصول (عنوان، توضیح قطعات، محور جدا شدن، زاویه دوربین) جدا
            از فایل مدل نگه داشته می‌شود تا بدون باز کردن Blender قابل ویرایش
            باشد.
          </li>
        </ol>
        <p>
          این جداسازی کمک می‌کند طراح روی مدل تمرکز کند و توسعه‌دهنده روی تعامل؛
          در عین حال هر دو روی نام قطعات به توافق می‌رسند.
        </p>
      </Section>

      <Section id="features" title="قابلیت‌های رایج در ویور محصول">
        <p>
          وقتی مدل داخل مرورگر است، معمولاً این فیچرها تجربه را از «فقط تماشا»
          به «درک محصول» نزدیک می‌کنند:
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <FeatureCard
            title="چرخش و زوم"
            description="کاربر با ماوس یا لمس، محصول را از زاویه‌های مختلف می‌بیند؛ معمولاً با OrbitControls."
          />
          <FeatureCard
            title="Explode / جدا کردن قطعات"
            description="قطعات طبق محور و فاصله از هم باز می‌شوند تا لایه‌های داخلی مشخص شود."
          />
          <FeatureCard
            title="هایلایت و توضیح قطعه"
            description="هاور یا انتخاب یک مش، آن را روشن می‌کند و عنوان/توضیح همان قطعه را نشان می‌دهد."
          />
          <FeatureCard
            title="انیمیشن خودکار"
            description="چرخش ملایم یا باز و بسته شدن دوره‌ای قطعات، صفحه را زنده نگه می‌دارد حتی بدون تعامل."
          />
          <FeatureCard
            title="نور و محیط"
            description="Environment و سایه‌ها حس واقعی‌تری به متریال فلز، پلاستیک و شیشه می‌دهند."
          />
          <FeatureCard
            title="متادیتا و کاتالوگ"
            description="هر محصول می‌تواند تگ، توضیح و لینک صفحه خودش را داشته باشد بدون تغییر فایل GLB."
          />
        </div>
        <p>
          تعریف Explode معمولاً به نام آبجکت‌های داخل GLB وصل می‌شود:
        </p>
        <CodeBlock>{`explode: [
  { name: "Cover", axis: "y", distance: 0.12 },
  { name: "Battery", axis: "x", distance: -0.18 },
  { name: "Main_Board", axis: "x", distance: 0.2 },
]`}</CodeBlock>
      </Section>

      <Section id="example" title="مثال پایانی: ربات AMR">
        <p>
          تا اینجا همه چیز عمومی بود و برای هر محصول سه‌بعدی صدق می‌کند. یک نمونه
          پیشرفته‌تر در همین پروژه،{" "}
          <Link
            href="/products/autonomous-mobile-robot"
            className="text-[#f27121] underline-offset-4 hover:underline"
          >
            ربات متحرک خودران (AMR)
          </Link>{" "}
          است.
        </p>
        <p>
          پایه کار همان است: یک فایل GLB از ربات لود می‌شود، با Three.js / Fiber
          رندر می‌گردد و Explode/هایلایت قطعات روی نام‌های داخل مدل کار می‌کند.
          تفاوت اینجاست که روی همان ویور، لایه‌های تعاملی بیشتری اضافه شده:
        </p>
        <ul className="list-disc space-y-2 pr-5 marker:text-[#f27121]">
          <li>حالت شیشه‌ای برای دیدن اجزای داخلی</li>
          <li>نمایش مفهومی سنسورها و اسکن LiDAR</li>
          <li>presetهای دوربین برای نمای ایزو، جلو و بالا</li>
          <li>
            شبیه‌ساز ساده مأموریت: برنامه‌ریزی مسیر، حرکت، تشخیص مانع و توقف
            اضطراری
          </li>
        </ul>
        <p>
          یعنی AMR نشان می‌دهد بعد از لود GLB، محدود به چرخش مدل نیستید؛ می‌توانید
          همان صحنه را به یک تجربه آموزشی یا دموی محصول گسترش دهید.
        </p>
      </Section>

      <footer className="rounded-2xl border border-[#f27121]/25 bg-[#f27121]/8 p-6">
        <p className="text-sm leading-7 text-slate-300">
          خلاصه:{" "}
          <strong className="font-medium text-white">GLB</strong> بسته‌ی مدل
          سه‌بعدی است؛{" "}
          <strong className="font-medium text-white">Three.js</strong> آن را
          رندر می‌کند؛{" "}
          <strong className="font-medium text-white">Fiber و Drei</strong> لود و
          تعامل را در React راحت می‌کنند. برای دیدن نتیجه، از{" "}
          <Link
            href="/"
            className="text-[#f27121] underline-offset-4 hover:underline"
          >
            صفحه محصولات
          </Link>{" "}
          هر کارتی را باز کنید.
        </p>
      </footer>
    </article>
  );
}
