"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useHasMounted } from "@/hooks/useHasMounted";
import ContactFooter from "../components/ContactFooter";
export default function FAQPage() {
  const hasMounted = useHasMounted();
  const [openItems, setOpenItems] = useState<number[]>([]);
  const toggleItem = (index: number) => {
    setOpenItems((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };
  if (!hasMounted) {
    return null;
  }
  const faqData = [
    {
      category: "Замовлення та доставка",
      questions: [
        {
          question: "Як оформити замовлення?",
          answer:
            "Оберіть товар, вкажіть розмір, додайте в кошик та перейдіть до оформлення. Заповніть контактні дані та оберіть спосіб доставки. Ми зв'яжемося з вами для підтвердження замовлення.",
        },
        {
          question: "Які способи доставки доступні?",
          answer:
            "Ми працюємо з Новою Поштою по всій Україні та пропонуємо самовивіз у Києві. Доставка Новою Поштою займає 1-3 робочі дні. Вартість доставки залежить від населеного пункту.",
        },
        {
          question: "Скільки коштує доставка?",
          answer:
            "Вартість доставки Новою Поштою залежить від населеного пункту та ваги посилки. Зазвичай це 50-80 грн. Самовивіз у Києві безкоштовний. Точну вартість повідомимо при підтвердженні замовлення.",
        },
        {
          question: "Коли я отримаю замовлення?",
          answer:
            "При наявності товару на складі відправляємо протягом 1-2 робочих днів. Доставка Новою Поштою займає додатково 1-3 дні. Загалом ви отримаєте замовлення через 2-5 робочих днів.",
        },
      ],
    },
    {
      category: "Розміри та якість",
      questions: [
        {
          question: "Як правильно обрати розмір?",
          answer:
            "У нас представлені розміри XS, S, M, L, XL. Рекомендуємо орієнтуватися на стандартну розмірну сітку. При сумнівах радимо обирати розмір більший. Детальну розмірну сітку можна знайти на сторінці кожного товару.",
        },
        {
          question: "З якого матеріалу виготовлені футболки?",
          answer:
            "Ми використовуємо якісний 100% бавовняний трикотаж щільністю 260 г/м². Матеріал приємний до тіла, дихає та зберігає форму після прання. Всі футболки проходять попередню обробку для запобігання усадці.",
        },
        {
          question: "Як доглядати за футболками S4S?",
          answer:
            "Рекомендуємо прати при температурі до 30°C, не використовувати відбілювачі, прасувати навиворіт при середній температурі. Не сушити на прямому сонці. Дотримуючись цих правил, ваша футболка зберігатиме вигляд роками.",
        },
      ],
    },
    {
      category: "Про S4S та товари",
      questions: [
        {
          question: "Що означає S4S?",
          answer:
            "S4S - це Students for Students (Студенти для студентів). Наш бренд створений студентами КШЕ для студентів КШЕ з метою об'єднання спільноти навколо спільних цінностей та якісного мерчу.",
        },
        {
          question: "Для яких факультетів доступний мерч?",
          answer:
            "У нас є дизайни для майже всіх факультетів КШЕ: EBD (Economics and Big Data), BE (Business Economics), SEBA (Software Engineering and Business Analytics), PS (Psychology), AI (Artificial Intelligence), LAW (Law), AM (Applied Mathematics), CS (Cybersecurity).",
        },
        {
          question: "Чи плануєте розширювати асортимент?",
          answer:
            "Так! Ми постійно працюємо над новими дизайнами та видами товарів. Плануємо худі, шопери, аксесуари та багато іншого. Слідкуйте за новинками в наших соцмережах.",
        },
        {
          question: "Чи можна замовити індивідуальний дизайн?",
          answer:
            "Наразі ми працюємо тільки з існуючими дизайнами. Але якщо у вас є цікава ідея, напишіть нам - ми завжди відкриті до співпраці та нових ідей від спільноти.",
        },
        {
          question: "Де виготовляються ваші товари?",
          answer:
            "Ми співпрацюємо з українськими виробниками, які забезпечують високу якість продукції та швидкі терміни виготовлення. Вся продукція проходить контроль якості перед відправкою.",
        },
      ],
    },
    {
      category: "Технічні питання",
      questions: [
        {
          question: "Не працює сайт або є технічні проблеми",
          answer:
            "Спробуйте оновити сторінку або очистити кеш браузера. Якщо проблема не зникла, зв'яжіться з нами через Telegram @S4Smerch або Instagram, і ми швидко допоможемо вирішити проблему.",
        },
        {
          question: "Як зв'язатися з підтримкою?",
          answer:
            "Найшвидший спосіб - Telegram @S4Smerch. Також можете написати в Instagram @s4s.merch, зателефонувати +380-731-95-27-58 або надіслати email на orders@s4s-merch.com. Відповідаємо зазвичай протягом кількох годин.",
        },
        {
          question: "Чи є мобільний додаток?",
          answer:
            "Наразі мобільного додатку немає, але наш сайт повністю адаптований для мобільних пристроїв. Ви можете зручно робити замовлення прямо з телефону через браузер.",
        },
      ],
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
            FAQ
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-xl text-white/80 max-w-3xl mx-auto"
          >
            Відповіді на найпоширеніші запитання про S4S Merch. Не знайшли
            відповідь? Зв'яжіться з нами!
          </motion.p>
        </div>
      </div>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-12 text-center"
        >
          <p className="text-lg text-gray-600">
            Ми зібрали найчастіші запитання від наших клієнтів. Натисніть на
            питання, щоб побачити відповідь.
          </p>
        </motion.div>
        {faqData.map((category, categoryIndex) => (
          <motion.div
            key={categoryIndex}
            initial={{ opacity: 0, y: 50 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: categoryIndex * 0.1 }}
            className="mb-12"
          >
            <h2 className="text-3xl font-bold text-gray-900 mb-8 text-center">
              {category.category}
            </h2>
            <div className="space-y-4">
              {category.questions.map((faq, faqIndex) => {
                const globalIndex = categoryIndex * 10 + faqIndex;
                const isOpen = openItems.includes(globalIndex);
                return (
                  <motion.div
                    key={faqIndex}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: faqIndex * 0.05 }}
                    className="bg-white border border-gray-200 rounded-2xl shadow-lg overflow-hidden hover:shadow-xl transition-all duration-300"
                  >
                    <button
                      onClick={() => toggleItem(globalIndex)}
                      className="w-full px-6 py-6 text-left flex items-center justify-between hover:bg-gray-50 transition-colors duration-200 cursor-pointer"
                    >
                      <h3 className="text-lg font-semibold text-gray-900 pr-4">
                        {faq.question}
                      </h3>
                      <motion.div
                        animate={{ rotate: isOpen ? 180 : 0 }}
                        transition={{ duration: 0.3 }}
                        className="flex-shrink-0"
                      >
                        <svg
                          className="w-6 h-6 text-primary"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      </motion.div>
                    </button>
                    <AnimatePresence>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3 }}
                          className="border-t border-gray-200 bg-gray-50"
                        >
                          <div className="px-6 py-6">
                            <p className="text-gray-700 leading-relaxed">
                              {faq.answer}
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        ))}
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="text-center bg-gradient-to-br from-primary/5 to-secondary/5 rounded-3xl p-12 mt-16"
        >
          <h2 className="text-3xl font-bold text-gray-900 mb-4">
            Не знайшли відповідь?
          </h2>
          <p className="text-lg text-gray-600 mb-8 max-w-2xl mx-auto">
            Наша команда завжди готова допомогти! Зв'яжіться з нами будь-яким
            зручним способом, і ми швидко відповімо на ваше запитання.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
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
              Написати в Telegram
            </a>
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
              Написати в Instagram
            </a>
            <a
              href="tel:+380731952758"
              className="inline-flex items-center justify-center px-8 py-4 bg-gradient-to-r from-green-500 to-green-600 text-white font-bold rounded-full hover:shadow-xl transition-all duration-300 cursor-pointer"
            >
              <svg
                className="w-5 h-5 mr-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                />
              </svg>
              Зателефонувати
            </a>
          </div>
        </motion.div>
      </div>
      <ContactFooter />
    </div>
  );
}