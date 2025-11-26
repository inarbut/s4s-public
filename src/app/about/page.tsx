"use client";
import Image from "next/image";
import { motion } from "framer-motion";
import { useHasMounted } from "@/hooks/useHasMounted";
import ContactFooter from "../components/ContactFooter";
export default function AboutPage() {
  const hasMounted = useHasMounted();
  if (!hasMounted) {
    return null;
  }
  const teamMembers = [
    {
      name: "Микола Сухінін",
      role: "Засновник, CEO",
      faculty: "EBD",
      bio: "Колишній студент БЕ. Продовжує захищати їхні цінності)",
      image: "/team/koliasik.jpg",
    },
    {
      name: "Софія Данілова",
      role: "Head of Marketing, Designer",
      faculty: "EBD",
      bio: "Свого часу була підвищена до голови маркетингу без власної згоди",
      image: "/team/sonia.jpg",
    },
    {
      name: "Лілія Червонецька",
      role: "Designer",
      faculty: "AI",
      bio: "Улюблена <del>шишка</del> шішка команди",
      image: "/team/lilia.JPEG",
    },
    {
      name: "Андрій Кондраток",
      role: "Scrum-master, Copywriter",
      faculty: "EBD",
      bio: "Пише цей текст для сайту",
      image: "/team/andrii.png",
    },
    {
      name: "Ілля Нарбут",
      role: "CTO",
      faculty: "EBD",
      bio: "Дуже хотів робити цей сайт",
      image: "/team/illia.png",
    },
    {
      name: "Анастасія Перунова",
      role: "Marketing specialist",
      faculty: "BE",
      bio: "Проходила хакатон по маркетингу від Genesis. Майже дипломований спеціаліст",
      image: "/team/anastasia.jpg",
    },
    {
      name: "Олег Вербівський",
      role: "Photographer",
      faculty: "BE",
      bio: "Street photographer з Академмістечка",
      image: "/team/oleh.jpg",
    },
    {
      name: "Арсен Гангало",
      role: "Manager, Бухгалтер",
      faculty: "EBD",
      bio: "Вічна опозиція до CEO на зустрічах",
      image: "/team/arsen.jpeg",
    },
  ];
  const milestones = [
    {
      year: "Травень 2025",
      title: "Народження ідеї",
      description:
        "Микола загорівся ідеєю студентського мерчу під час однієї з душевних розмов на колівінгу, і зібрав перший склад команди",
    },
    {
      year: "Травень - Червень 2025",
      title: "Перші дизайни",
      description:
        "Перші брейншторми, нариси, штанги від академдиректорів. І перші успішні дизайни",
    },
    {
      year: "27 червня 2025",
      title: "Доставка першого замовлення",
      description:
        "Психологи перші довірились нашій команді, замовили більше десяти футболок, і дали нашій команді впевненості",
    },
    {
      year: "6 вересня 2025",
      title: "Велкам дей",
      description:
        "Дизайни усіх спеціальностей були готові, і розлітались як гарячі пиріжки. Дякую усім, хто завітав до нас на велкам деї) Очікуйте на подальші апдейти",
    },
  ];
  milestones.reverse();
  const values = [
    {
      icon: "🎓",
      title: "Ми - бренд",
      description:
        "Бренд зі своєю історією, зі своїми цінностями, зі своєю душею. В наш дизайн вкладений студентський живий сенс. Локальні приколи, цінності та ідентичність кожної програми - це те, що ми як команда зібрали докупи та увіковічнили ",
    },
    {
      icon: "🤝",
      title: "Спільнота",
      description:
        "Ми вирішуємо одну з головних проблем студентської спільноти кше - її відсутність. Через дизайн, через спілкування, опитування і тд - ми обʼєднуємо студенство нашого університету в тому чи іншому аспекті. ",
    },
    {
      icon: "❤️",
      title: "Любов",
      description: "Ми любимо те, що робимо. Наш продукт зроблений з любовʼю",
    },
  ];
  return (
    <div className="min-h-screen w-full bg-white flex flex-col">
      <div className="w-full bg-gradient-to-br from-primary via-primary-dark to-secondary py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.h1
            initial={{ opacity: 0, y: -30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-5xl sm:text-6xl font-extrabold text-white mb-6"
          >
            Про S4S
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-xl text-white/80 max-w-3xl mx-auto"
          >
            Історія, яку ми розповідаємо від студентів для студентів
          </motion.p>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <motion.section
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="mb-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-4xl font-bold text-gray-900 mb-6">
                Наша місія
              </h2>
              <p className="text-lg text-gray-700 leading-relaxed mb-6">
                S4S як команда виникла з досить очевидної ідеї: створити бренд,
                який не просто продає одяг, а будує спільноту. Ми помітили, що
                студенти КШЕ мають унікальну культуру, цінності та амбіції. Їх
                варто відзначити та підкреслити.
              </p>
              <p className="text-lg text-gray-700 leading-relaxed mb-6">
                Кожна футболка S4S — це не просто предмет гардеробу. Це символ
                приналежності до спільноти людей, які прагнуть змінювати світ.
              </p>
              <p className="text-lg text-gray-700 leading-relaxed">
                Ми створюємо мерч для студентів, разом зі студентами, щоб кожен
                міг пишатися своєю спеціальністю та університетом.
              </p>
            </div>
            <div className="relative">
              <div className="bg-gradient-to-br from-primary/10 to-secondary/10 rounded-3xl p-8 lg:p-12">
                <div className="aspect-square bg-white rounded-2xl flex items-center justify-center shadow-lg">
                  <Image
                    src="/logo.jpg"
                    alt="S4S Logo"
                    width={400}
                    height={400}
                    className="w-full h-full object-contain p-8 rounded-2xl"
                    priority
                  />
                </div>
              </div>
            </div>
          </div>
        </motion.section>
        <motion.section
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="mb-20"
        >
          <h2 className="text-4xl font-bold text-gray-900 text-center mb-16">
            Наші цінності
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {values.map((value, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="text-center p-6 bg-gradient-to-br from-gray-50 to-white rounded-3xl shadow-lg hover:shadow-xl transition-all duration-300"
              >
                <div className="text-5xl mb-4">{value.icon}</div>
                <h3 className="text-xl font-bold text-gray-900 mb-3">
                  {value.title}
                </h3>
                <p className="text-gray-600 leading-relaxed">
                  {value.description}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.section>
        <motion.section
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="mb-20"
        >
          <h2 className="text-4xl font-bold text-gray-900 text-center mb-16">
            Наша команда
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {teamMembers.map((member, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="bg-white rounded-3xl shadow-lg overflow-hidden hover:shadow-xl transition-all duration-300 group flex flex-col"
              >
                <div className="aspect-square relative bg-gradient-to-br from-primary/10 to-secondary/10 overflow-hidden">
                  <Image
                    src={member.image}
                    alt={member.name}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  />
                </div>
                <div className="p-6 flex-grow flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xl font-bold text-gray-900">
                      {member.name}
                    </h3>
                    <span className="px-2 py-1 bg-primary text-white text-xs rounded-full">
                      {member.faculty}
                    </span>
                  </div>
                  <p className="text-primary font-semibold mb-3">
                    {member.role}
                  </p>
                  <p
                    className="text-gray-600 text-sm leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: member.bio }}
                  ></p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.section>
        <motion.section
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="mb-20"
        >
          <h2 className="text-4xl font-bold text-gray-900 text-center mb-16">
            Наша історія
          </h2>
          <div className="relative">
            <div className="absolute left-1/2 transform -translate-x-1/2 h-full w-1 bg-gradient-to-b from-primary to-secondary"></div>
            {milestones.map((milestone, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: index % 2 === 0 ? -50 : 50 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.2 }}
                className={`relative flex items-center mb-12 ${
                  index % 2 === 0 ? "justify-start" : "justify-end"
                }`}
              >
                <div
                  className={`w-5/12 sm:w-5/12 w-full ${
                    index % 2 === 0
                      ? "text-right pr-2 sm:pr-8"
                      : "text-left pl-2 sm:pl-8"
                  }`}
                >
                  <div className="bg-white rounded-3xl shadow-lg p-4 sm:p-6 border border-gray-100">
                    <div className="text-xl sm:text-2xl font-bold text-primary mb-2 break-words">
                      {milestone.year}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-3 break-words">
                      {milestone.title}
                    </h3>
                    <p className="text-gray-600 leading-relaxed text-sm sm:text-base break-words">
                      {milestone.description}
                    </p>
                  </div>
                </div>
                <div className="absolute left-1/2 transform -translate-x-1/2 w-4 h-4 bg-primary rounded-full border-4 border-white shadow-lg hidden sm:block"></div>{" "}
              </motion.div>
            ))}
          </div>
        </motion.section>
        <motion.section
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="text-center bg-gradient-to-br from-primary/5 to-secondary/5 rounded-3xl p-12"
        >
          <h2 className="text-4xl font-bold text-gray-900 mb-6">
            Приєднуйтесь до спільноти
          </h2>
          <p className="text-xl text-gray-700 mb-8 max-w-3xl mx-auto leading-relaxed">
            S4S — це більше ніж бренд одягу. Це спільнота студентів, які
            підтримують один одного, ділиться знаннями та разом будують
            майбутнє. Станьте частиною нашої історії!
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a
              href="https://www.instagram.com/s4s.merch"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center px-8 py-4 bg-gradient-to-r from-pink-500 to-purple-600 text-white font-bold rounded-full hover:shadow-xl transition-all duration-300 cursor-pointer"
            >
              <svg
                className="w-5 h-5 mr-2"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
              Слідкуйте в Instagram
            </a>
            <a
              href="https://t.me/S4Smerch"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center px-8 py-4 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-bold rounded-full hover:shadow-xl transition-all duration-300 cursor-pointer"
            >
              <svg
                className="w-5 h-5 mr-2"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="m20.665 3.717-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l.002.001-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.789l3.019-14.228c.309-1.239-.473-1.8-1.282-1.434z" />
              </svg>
              Приєднуйтесь в Telegram
            </a>
          </div>
        </motion.section>
      </div>
      <ContactFooter />
    </div>
  );
}