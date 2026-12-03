import React from "react";
import { Phone } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import { motion } from "@/lib/motion";
import { brand } from "../mock/mock";

const FloatingButtons = () => {
  return (
    <div className="fixed right-4 sm:right-5 bottom-20 lg:bottom-5 z-40 flex flex-col gap-3" data-testid="floating-buttons">
      <motion.a
        whileHover={{ scale: 1.12, rotateY: 18 }}
        whileTap={{ scale: 0.94 }}
        href={`tel:${brand.phone.replace(/\s/g, "")}`}
        className="w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center rounded-full bg-[#D6245F] text-white shadow-lg shadow-[#E62E6B]/40"
        aria-label="Call"
        data-testid="floating-call-btn"
      >
        <Phone size={20} className="sm:w-6 sm:h-6" /><span className="sr-only">Call Rekha</span>
      </motion.a>
      <motion.a
        whileHover={{ scale: 1.12, rotateY: 18 }}
        whileTap={{ scale: 0.94 }}
        href={brand.whatsappUrl}
        target="_blank"
        rel="nofollow noreferrer"
        className="w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-[#25D366]/30"
        aria-label="WhatsApp"
        data-testid="floating-whatsapp-btn"
      >
        <FaWhatsapp size={22} className="sm:w-6 sm:h-6" /><span className="sr-only">Chat with Rekha on WhatsApp</span>
      </motion.a>
    </div>
  );
};

export default FloatingButtons;
