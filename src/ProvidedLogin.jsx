import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { errorMessage } from './lib/format';
import {
  Eye,
  EyeOff,
  Check,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

/**
 * ============================================================================
 * SCENE 1: ONLINE LEARNING 3D INTERACTION (Image 1 - myEdlinks Hero)
 * Every component springs in sequentially with continuous GIF-like floating,
 * waving, and pulsing "Accept" action.
 * ============================================================================
 */
function SceneOnlineLearning() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.45 }}
      className="relative w-full h-full flex flex-col items-center justify-center px-6 py-8 select-none"
    >
      {/* Headline matching reference */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="text-center max-w-[380px] mb-4 z-20"
      >
        <h2 className="text-[22px] sm:text-[25px] font-bold text-[#1E293B] leading-snug">
          Make online collaboration easy for{' '}
          <span className="text-[#F37A24]">your team</span> and{' '}
          <span className="text-[#F37A24]">your projects</span>!
        </h2>
      </motion.div>

      {/* Main Isometric/3D Scene Canvas */}
      <div className="relative w-full max-w-[460px] h-[360px] flex items-center justify-center">
        {/* Soft Sky Blue Floor Blob */}
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 120, damping: 16, delay: 0.15 }}
          className="absolute bottom-2 w-[380px] h-[120px] rounded-full bg-[#DCE9FA] blur-md"
        />

        {/* Floating Pencil Card (Top Left) */}
        <motion.div
          initial={{ opacity: 0, scale: 0.3, x: -30, y: -20 }}
          animate={{
            opacity: 1,
            scale: 1,
            x: 0,
            y: [0, -8, 0],
          }}
          transition={{
            opacity: { duration: 0.4, delay: 0.35 },
            scale: { type: 'spring', stiffness: 200, delay: 0.35 },
            y: { duration: 3.2, repeat: Infinity, ease: 'easeInOut', delay: 0.6 },
          }}
          className="absolute top-4 left-4 sm:left-7 w-16 h-16 rounded-2xl bg-white shadow-[0_14px_30px_rgba(30,58,138,0.12)] flex items-center justify-center z-20 border border-white"
        >
          <svg viewBox="0 0 48 48" className="w-9 h-9">
            <g transform="rotate(-45 24 24)">
              <rect x="20" y="6" width="8" height="28" rx="2" fill="#F59E0B" />
              <rect x="20" y="6" width="8" height="6" rx="1.5" fill="#EF4444" />
              <polygon points="20,34 28,34 24,43" fill="#FDE68A" />
              <polygon points="23,40 25,40 24,43" fill="#1E293B" />
            </g>
          </svg>
        </motion.div>

        {/* Wall Shelf + Potted Plant & Bottles (Background) */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.25 }}
          className="absolute top-6 left-24 sm:left-28 flex flex-col items-center z-10"
        >
          <div className="flex items-end gap-2.5 px-2">
            <div className="w-4 h-7 rounded-t-md bg-[#CBE1F6]" />
            {/* Mini Plant */}
            <div className="flex flex-col items-center">
              <div className="flex -space-x-1">
                <div className="w-2 h-6 bg-[#2F6D5D] rounded-full -rotate-12" />
                <div className="w-2 h-7 bg-[#3B8773] rounded-full" />
                <div className="w-2 h-6 bg-[#2F6D5D] rounded-full rotate-12" />
              </div>
              <div className="w-6 h-5 bg-[#9BBCE0] rounded-b-md" />
            </div>
            <div className="w-3.5 h-5 rounded-t-sm bg-[#DDEAF8]" />
          </div>
          <div className="w-28 h-2 bg-white rounded-full shadow-sm" />
        </motion.div>

        {/* Floating Red Bookmark Card (Top Right) */}
        <motion.div
          initial={{ opacity: 0, scale: 0.3, x: 30 }}
          animate={{
            opacity: 1,
            scale: 1,
            x: 0,
            y: [0, -10, 0],
          }}
          transition={{
            opacity: { duration: 0.4, delay: 0.5 },
            scale: { type: 'spring', stiffness: 200, delay: 0.5 },
            y: { duration: 3.6, repeat: Infinity, ease: 'easeInOut', delay: 0.8 },
          }}
          className="absolute top-2 right-5 sm:right-9 w-16 h-16 rounded-2xl bg-white shadow-[0_14px_30px_rgba(30,58,138,0.12)] flex items-center justify-center z-30"
        >
          <svg viewBox="0 0 40 40" className="w-8 h-8">
            <path
              d="M12 6H28V34L20 28L12 34V6Z"
              fill="#E53935"
              stroke="#C62828"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
        </motion.div>

        {/* Giant Smartphone Portal (Right Center) */}
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 130, damping: 16, delay: 0.3 }}
          className="relative ml-24 sm:ml-28 w-[185px] h-[290px] rounded-[28px] bg-gradient-to-b from-[#E5F0FC] to-[#CFE2F7] p-2.5 shadow-[0_22px_45px_rgba(29,78,216,0.16)] border-2 border-white z-10"
        >
          {/* Phone Inner Screen */}
          <div className="w-full h-full rounded-[20px] bg-gradient-to-b from-[#F8FBFF] to-[#EBF3FC] flex flex-col items-center justify-between p-3 relative overflow-visible">
            {/* Speaker Notch */}
            <div className="w-12 h-1.5 rounded-full bg-[#CBD5E1]" />

            {/* Lecturer Popping Out of Phone Screen */}
            <motion.div
              initial={{ scale: 0.6, opacity: 0, y: 20 }}
              animate={{
                scale: 1,
                opacity: 1,
                y: [0, -4, 0],
              }}
              transition={{
                scale: { type: 'spring', stiffness: 180, delay: 0.55 },
                opacity: { duration: 0.4, delay: 0.55 },
                y: { duration: 2.8, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="relative flex flex-col items-center -mt-2"
            >
              <svg viewBox="0 0 150 155" className="w-[145px] h-[145px] overflow-visible">
                {/* Yellow Sweater Torso */}
                <path
                  d="M32 95 C32 76 118 76 118 95 L112 145 H38 L32 95 Z"
                  fill="#F59E0B"
                />
                {/* Sleeve White Stripes */}
                <rect x="33" y="106" width="16" height="3.5" rx="1.5" fill="white" />
                <rect x="32" y="113" width="16" height="3.5" rx="1.5" fill="white" />
                <rect x="101" y="106" width="16" height="3.5" rx="1.5" fill="white" />
                <rect x="102" y="113" width="16" height="3.5" rx="1.5" fill="white" />

                {/* Neck & Head */}
                <rect x="67" y="58" width="16" height="20" rx="7" fill="#7C2D48" />
                <rect x="55" y="20" width="40" height="44" rx="20" fill="#883352" />
                {/* Curly Dark Hair */}
                <path
                  d="M53 36 C51 14 99 14 97 36 C91 27 59 27 53 36 Z"
                  fill="#1E1B2E"
                />
                {/* Glasses */}
                <circle cx="67" cy="41" r="6.5" stroke="#FDE047" strokeWidth="2" fill="none" />
                <circle cx="83" cy="41" r="6.5" stroke="#FDE047" strokeWidth="2" fill="none" />
                <line x1="73.5" y1="41" x2="76.5" y2="41" stroke="#FDE047" strokeWidth="2" />
                {/* Smile */}
                <path d="M70 52 Q75 56 80 52" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />

                {/* Blue Drink Cup with Straw & Flower */}
                <g transform="translate(22, 48) rotate(-18)">
                  <rect x="4" y="10" width="18" height="28" rx="4" fill="#3B82F6" />
                  <line x1="13" y1="10" x2="17" y2="-4" stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round" />
                  <circle cx="7" cy="4" r="4" fill="#FACC15" />
                </g>
              </svg>
            </motion.div>

            {/* Floating 3D Teal "Accept" Button */}
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{
                scale: [1, 1.06, 1],
                opacity: 1,
              }}
              transition={{
                opacity: { duration: 0.35, delay: 0.7 },
                scale: { duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: 0.8 },
              }}
              className="-ml-10 mb-4 px-7 py-2.5 rounded-xl bg-gradient-to-r from-[#26A69A] to-[#2BBBAD] text-white font-bold text-[16px] shadow-[0_12px_24px_rgba(38,166,154,0.38)] border border-white/40 cursor-pointer"
            >
              Accept
            </motion.div>
          </div>
        </motion.div>

        {/* Student Sitting in Pink Armchair (Left Foreground) */}
        <motion.div
          initial={{ opacity: 0, x: -45, y: 20 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ type: 'spring', stiffness: 130, damping: 16, delay: 0.45 }}
          className="absolute left-4 sm:left-8 bottom-5 z-20"
        >
          <svg viewBox="0 0 210 220" className="w-[195px] h-[205px] overflow-visible">
            {/* Pink Armchair */}
            <path
              d="M22 86 C22 72 48 72 54 88 L66 154 H116 C126 154 130 168 122 176 H44 C30 176 22 162 22 146 V86 Z"
              fill="#F3D6DF"
            />
            <path
              d="M42 126 H92 C102 126 106 140 96 144 H42 V126 Z"
              fill="#E7BECA"
            />
            {/* Chair Wooden Legs */}
            <line x1="46" y1="176" x2="40" y2="206" stroke="#8D5B4C" strokeWidth="5" strokeLinecap="round" />
            <line x1="112" y1="176" x2="118" y2="206" stroke="#8D5B4C" strokeWidth="5" strokeLinecap="round" />

            {/* Student Legs & Shoes */}
            <path
              d="M78 144 H128 L156 196 H142 L118 158 H78 V144 Z"
              fill="#1E3A8A"
            />
            <ellipse cx="156" cy="198" rx="12" ry="5" fill="#1E293B" />

            {/* Student Blue Shirt Torso */}
            <path
              d="M64 88 C64 76 96 76 98 90 L104 144 H68 L64 88 Z"
              fill="#2563EB"
            />
            {/* Magenta Sleeve Accent */}
            <path d="M74 88 L98 98 L92 114 L70 104 Z" fill="#DB2777" />

            {/* Student Head & Hair */}
            <rect x="76" y="64" width="12" height="16" rx="5" fill="#FDBA8C" />
            <circle cx="84" cy="52" r="16" fill="#FDBA8C" />
            <path
              d="M68 50 C66 32 96 28 102 42 C94 42 84 44 76 54 Z"
              fill="#7F1D1D"
            />

            {/* Arm Holding Document & Pointing to Accept */}
            <motion.g
              animate={{ rotate: [0, -3, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '88px 104px' }}
            >
              <path
                d="M86 102 L124 116 L154 128"
                stroke="#FDBA8C"
                strokeWidth="9"
                strokeLinecap="round"
                fill="none"
              />
              {/* Floating Document Sheet */}
              <rect
                x="112"
                y="84"
                width="34"
                height="24"
                rx="3"
                transform="rotate(-10 112 84)"
                fill="white"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <line x1="118" y1="91" x2="138" y2="88" stroke="#64748B" strokeWidth="2" />
              <line x1="119" y1="97" x2="134" y2="95" stroke="#94A3B8" strokeWidth="2" />
            </motion.g>
          </svg>
        </motion.div>

        {/* Floating Folder Card (Bottom Left) */}
        <motion.div
          initial={{ opacity: 0, scale: 0.4, y: 20 }}
          animate={{
            opacity: 1,
            scale: 1,
            y: [0, -6, 0],
          }}
          transition={{
            opacity: { duration: 0.4, delay: 0.65 },
            scale: { type: 'spring', stiffness: 200, delay: 0.65 },
            y: { duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 1 },
          }}
          className="absolute bottom-4 left-6 sm:left-10 w-16 h-16 rounded-2xl bg-white shadow-[0_14px_30px_rgba(30,58,138,0.12)] flex items-center justify-center z-30"
        >
          <svg viewBox="0 0 44 44" className="w-9 h-9">
            <path d="M6 12H18L22 16H38V34H6V12Z" fill="#2E7D32" />
            <rect x="9" y="18" width="26" height="4" rx="1" fill="#FBBF24" />
            <rect x="7" y="21" width="30" height="13" rx="2" fill="#4CAF50" />
          </svg>
        </motion.div>

        {/* Tulip Flower Pot (Bottom Right) */}
        <motion.div
          initial={{ opacity: 0, scale: 0.5, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 160, delay: 0.75 }}
          className="absolute bottom-2 right-6 sm:right-10 z-20"
        >
          <svg viewBox="0 0 80 110" className="w-[74px] h-[102px]">
            {/* Stems & Leaves */}
            <path d="M40 65 L26 28 M40 65 L40 20 M40 65 L54 26 M40 65 L32 38 M40 65 L48 36" stroke="#2E7D32" strokeWidth="3" strokeLinecap="round" />
            <path d="M35 65 C20 52 18 38 28 45" fill="#43A047" />
            <path d="M45 65 C60 52 62 38 52 45" fill="#43A047" />
            {/* Colorful Tulips */}
            <ellipse cx="26" cy="24" rx="5" ry="7" fill="#EF4444" />
            <ellipse cx="40" cy="17" rx="5.5" ry="7.5" fill="#FACC15" />
            <ellipse cx="54" cy="23" rx="5" ry="7" fill="#F97316" />
            <ellipse cx="32" cy="34" rx="4.5" ry="6.5" fill="#EC4899" />
            <ellipse cx="48" cy="33" rx="4.5" ry="6.5" fill="#FDE047" />
            {/* Blue Ribbed Planter Pot */}
            <path d="M22 65 H58 L53 104 H27 L22 65 Z" fill="#5B9BD5" />
            <rect x="20" y="61" width="40" height="6" rx="2" fill="#4A89C7" />
          </svg>
        </motion.div>
      </div>
    </motion.div>
  );
}

/**
 * ============================================================================
 * SCENE 2: ISOMETRIC KANBAN BOARD & LIVE SYNC CARD (Image 2)
 * Isometric board enters, columns populate with To Do / In Progress / Done
 * cards, and the purple sync card loops across columns with motion trails.
 * ============================================================================
 */
function SceneIsometricKanban() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.45 }}
      className="relative w-full h-full flex flex-col items-center justify-center px-6 py-8 select-none"
    >
      <motion.div
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.1 }}
        className="text-center max-w-[380px] mb-2 z-20"
      >
        <span className="inline-block px-3 py-1 rounded-full bg-[#EEF2FF] text-[#4F46E5] text-[11px] font-semibold mb-2">
          Project workflow
        </span>
        <h2 className="text-[21px] sm:text-[24px] font-bold text-[#1E293B] leading-snug">
          Track work from <span className="text-[#5B54E8]">To Do</span> to{' '}
          <span className="text-[#5B54E8]">Done</span> in real time
        </h2>
      </motion.div>

      <div className="relative w-full max-w-[470px] h-[350px] flex items-center justify-center">
        <svg
          viewBox="0 0 500 380"
          className="w-full h-full overflow-visible drop-shadow-[0_24px_38px_rgba(91,84,232,0.16)]"
        >
          <defs>
            <linearGradient id="boardEdge" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7C75F5" />
              <stop offset="100%" stopColor="#564EE6" />
            </linearGradient>
            <linearGradient id="purpleCard" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6C64F7" />
              <stop offset="100%" stopColor="#4F46E5" />
            </linearGradient>
          </defs>

          {/* 1. Isometric Tablet Base */}
          <motion.g
            initial={{ opacity: 0, y: 35, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 120, damping: 16, delay: 0.15 }}
          >
            {/* Bottom Purple Rim */}
            <path
              d="M42 196 L288 64 C298 59 310 59 320 64 L466 146 C476 152 476 164 466 170 L220 302 C210 307 198 307 188 302 L42 220 C32 214 32 202 42 196 Z"
              fill="url(#boardEdge)"
            />
            {/* Top White/Slate Board Surface */}
            <path
              d="M42 188 L288 56 C298 51 310 51 320 56 L466 138 C476 144 476 156 466 162 L220 294 C210 299 198 299 188 294 L42 212 C32 206 32 194 42 188 Z"
              fill="#F8FAFC"
              stroke="#E2E8F0"
              strokeWidth="2"
            />
          </motion.g>

          {/* 2. Isometric Projected Kanban Columns */}
          <g transform="translate(298, 66) rotate(29.5) skewX(-31)">
            {/* Column 1: To Do */}
            <motion.g
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.35 }}
            >
              <rect
                x="-195"
                y="14"
                width="82"
                height="168"
                rx="10"
                fill="#F1F5F9"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <text x="-183" y="32" fill="#334155" fontSize="11" fontWeight="700">
                To Do
              </text>

              {/* Card 1 */}
              <g transform="translate(-187, 42)">
                <rect width="66" height="32" rx="6" fill="white" stroke="#CBD5E1" strokeWidth="1.2" />
                <rect x="8" y="8" width="12" height="14" rx="2" stroke="#6366F1" strokeWidth="1.2" fill="none" />
                <line x1="25" y1="12" x2="56" y2="12" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="25" y1="19" x2="46" y2="19" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
              </g>

              {/* Card 2 (Highlighted Purple Checked Card) */}
              <motion.g
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', delay: 0.5 }}
                transform="translate(-187, 81)"
              >
                <rect width="66" height="32" rx="6" fill="url(#purpleCard)" />
                <rect x="8" y="8" width="12" height="14" rx="2" stroke="white" strokeWidth="1.3" fill="none" />
                <path d="M11 15 L13.5 17.5 L18 12.5" stroke="white" strokeWidth="1.4" fill="none" />
                <line x1="25" y1="12" x2="56" y2="12" stroke="white" strokeOpacity="0.85" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="25" y1="19" x2="46" y2="19" stroke="white" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" />
              </motion.g>

              {/* Card 3 */}
              <g transform="translate(-187, 120)">
                <rect width="66" height="32" rx="6" fill="white" stroke="#CBD5E1" strokeWidth="1.2" />
                <circle cx="14" cy="16" r="6" stroke="#94A3B8" strokeWidth="1.2" fill="none" />
                <line x1="25" y1="12" x2="54" y2="12" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="25" y1="19" x2="42" y2="19" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            </motion.g>

            {/* Column 2: In Progress */}
            <motion.g
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.5 }}
            >
              <rect
                x="-102"
                y="14"
                width="82"
                height="168"
                rx="10"
                fill="#F1F5F9"
                stroke="#6366F1"
                strokeWidth="1.4"
              />
              <text x="-90" y="32" fill="#334155" fontSize="11" fontWeight="700">
                In Progress
              </text>

              {/* Top Card */}
              <g transform="translate(-94, 42)">
                <rect width="66" height="32" rx="6" fill="white" stroke="#CBD5E1" strokeWidth="1.2" />
                <rect x="8" y="8" width="12" height="14" rx="2" stroke="#6366F1" strokeWidth="1.2" fill="none" />
                <line x1="25" y1="12" x2="56" y2="12" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="25" y1="19" x2="44" y2="19" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
              </g>

              {/* Bottom Slot Card */}
              <g transform="translate(-94, 114)">
                <rect width="66" height="32" rx="6" fill="white" stroke="#818CF8" strokeWidth="1.3" />
                <rect x="8" y="8" width="12" height="14" rx="2" stroke="#6366F1" strokeWidth="1.2" fill="none" />
                <line x1="25" y1="12" x2="54" y2="12" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="25" y1="19" x2="42" y2="19" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            </motion.g>

            {/* Column 3: Done */}
            <motion.g
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.65 }}
            >
              <rect
                x="-9"
                y="14"
                width="82"
                height="168"
                rx="10"
                fill="#F1F5F9"
                stroke="#6366F1"
                strokeWidth="1.4"
              />
              <text x="3" y="32" fill="#334155" fontSize="11" fontWeight="700">
                Done
              </text>

              <g transform="translate(-1, 42)">
                <rect width="66" height="32" rx="6" fill="white" stroke="#CBD5E1" strokeWidth="1.2" />
                <rect x="8" y="8" width="12" height="14" rx="2" stroke="#94A3B8" strokeWidth="1.2" fill="none" />
                <line x1="25" y1="12" x2="56" y2="12" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="25" y1="19" x2="44" y2="19" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
              </g>

              <g transform="translate(-1, 81)">
                <rect width="66" height="32" rx="6" fill="white" stroke="#CBD5E1" strokeWidth="1.2" />
                <line x1="12" y1="12" x2="54" y2="12" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="12" y1="19" x2="42" y2="19" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            </motion.g>

            {/* 3. Levitating Purple Sync Card Moving Between In Progress & Done */}
            <motion.g
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{
                opacity: 1,
                scale: 1,
                x: [-78, -28, -78],
                y: [68, 56, 68],
              }}
              transition={{
                opacity: { duration: 0.4, delay: 0.8 },
                scale: { type: 'spring', delay: 0.8 },
                x: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
                y: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
              }}
            >
              {/* Motion Trail Arcs */}
              <path
                d="M-6 24 C-14 42 -12 58 -2 68"
                stroke="#6366F1"
                strokeOpacity="0.35"
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d="M52 24 C60 42 58 58 48 68"
                stroke="#6366F1"
                strokeOpacity="0.35"
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
              />
              {/* Floating Purple Card */}
              <rect
                width="68"
                height="34"
                rx="7"
                fill="url(#purpleCard)"
                stroke="white"
                strokeWidth="1.2"
              />
              {/* Refresh / Sync Icon */}
              <g transform="translate(34, 17)">
                <path
                  d="M-6 0 A6 6 0 1 1 4 4.5"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  fill="none"
                />
                <polygon points="-9,-1 -3,-1 -6,4" fill="white" />
              </g>
            </motion.g>
          </g>
        </svg>
      </div>
    </motion.div>
  );
}

/**
 * ============================================================================
 * SCENE 3: 3D TEAM COLLABORATION & 5 HOLOGRAPHIC SCREENS (Image 3)
 * Central collaboration desk appears, 3 team members type, data cables connect
 * outward, and the 5 glowing blue holographic UI panels rise sequentially.
 * ============================================================================
 */
function SceneTeamHolograms() {
  const panels = [
    { x: 26, y: 82, w: 66, h: 112, skewY: -22, delay: 0.45 },
    { x: 108, y: 38, w: 72, h: 116, skewY: -18, delay: 0.58 },
    { x: 204, y: 18, w: 84, h: 108, skewY: 0, delay: 0.7 },
    { x: 306, y: 34, w: 74, h: 118, skewY: 18, delay: 0.82 },
    { x: 394, y: 80, w: 68, h: 114, skewY: 22, delay: 0.94 },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.45 }}
      className="relative w-full h-full flex flex-col items-center justify-center px-6 py-8 select-none"
    >
      <motion.div
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.1 }}
        className="text-center max-w-[390px] mb-2 z-20"
      >
        <span className="inline-block px-3 py-1 rounded-full bg-[#EFF6FF] text-[#2563EB] text-[11px] font-semibold mb-2">
          Team collaboration
        </span>
        <h2 className="text-[21px] sm:text-[24px] font-bold text-[#1E293B] leading-snug">
          Bring <span className="text-[#2563EB]">your work tools</span>{' '}
          together in one workspace
        </h2>
      </motion.div>

      <div className="relative w-full max-w-[490px] h-[360px] flex items-center justify-center">
        <svg viewBox="0 0 500 370" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="holoBlue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B5BFD" />
              <stop offset="100%" stopColor="#6BA5FF" stopOpacity="0.88" />
            </linearGradient>
          </defs>

          {/* 1. Data Connection Lines Radiating From Center Table */}
          <motion.g
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.35 }}
            stroke="#5B8DF9"
            strokeWidth="2.5"
            fill="none"
          >
            <path d="M180 245 L62 222" />
            <path d="M195 225 L144 176" />
            <path d="M248 205 L248 135" />
            <path d="M295 225 L344 174" />
            <path d="M325 245 L426 222" />
          </motion.g>

          {/* Animated Data Pulses Traveling Along Lines */}
          <motion.circle
            r="4"
            fill="#2563EB"
            animate={{ cx: [248, 62], cy: [240, 222], opacity: [1, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
          />
          <motion.circle
            r="4"
            fill="#2563EB"
            animate={{ cx: [248, 426], cy: [240, 222], opacity: [1, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut', delay: 0.6 }}
          />
          <motion.circle
            r="4"
            fill="#2563EB"
            animate={{ cx: [248, 248], cy: [215, 135], opacity: [1, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut', delay: 1.1 }}
          />

          {/* 2. Five Floating Holographic Blue UI Panels */}
          {panels.map((p, idx) => (
            <motion.g
              key={idx}
              initial={{ opacity: 0, y: 28, scale: 0.75 }}
              animate={{
                opacity: 1,
                y: [0, -6, 0],
                scale: 1,
              }}
              transition={{
                opacity: { duration: 0.4, delay: p.delay },
                scale: { type: 'spring', stiffness: 150, delay: p.delay },
                y: {
                  duration: 2.8 + idx * 0.25,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: p.delay + 0.4,
                },
              }}
            >
              <g transform={`translate(${p.x}, ${p.y}) skewY(${p.skewY})`}>
                {/* 3D Depth Extrusion */}
                <rect
                  x="4"
                  y="3"
                  width={p.w}
                  height={p.h}
                  rx="10"
                  fill="#2B44D8"
                />
                {/* Glassy Blue Front Panel */}
                <rect
                  width={p.w}
                  height={p.h}
                  rx="10"
                  fill="url(#holoBlue)"
                  stroke="#93C5FD"
                  strokeWidth="1.2"
                />
                {/* Header Bar & Skeleton Lines */}
                <rect x="10" y="12" width={p.w * 0.45} height="6" rx="3" fill="white" fillOpacity="0.85" />
                <circle cx={p.w - 14} cy="15" r="4" fill="white" fillOpacity="0.6" />
                <line x1="10" y1="30" x2={p.w - 12} y2="30" stroke="white" strokeOpacity="0.65" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="10" y1="40" x2={p.w - 18} y2="40" stroke="white" strokeOpacity="0.5" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="10" y1="50" x2={p.w - 14} y2="50" stroke="white" strokeOpacity="0.5" strokeWidth="2.5" strokeLinecap="round" />
                <rect x="10" y="64" width={p.w - 20} height="22" rx="5" fill="white" fillOpacity="0.22" />
              </g>
            </motion.g>
          ))}

          {/* 3. Central Isometric Collaboration Desk & 3 Team Members */}
          <motion.g
            initial={{ opacity: 0, scale: 0.85, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 130, delay: 0.2 }}
          >
            {/* Back Person (Purple Shirt + Laptop) */}
            <g transform="translate(206, 152)">
              <rect x="2" y="14" width="32" height="36" rx="6" fill="#3B5BFD" />
              <path d="M12 36 C12 24 44 24 44 36 L48 58 H8 L12 36 Z" fill="#A5B4FC" />
              <circle cx="28" cy="18" r="10" fill="#FDBA8C" />
              <path d="M18 18 C18 6 38 6 38 18 Z" fill="#1E1B4B" />
            </g>

            {/* Isometric White Table */}
            <polygon
              points="168,242 252,196 338,242 252,288"
              fill="#FFFFFF"
              stroke="#DBEAFE"
              strokeWidth="2"
            />
            <polygon points="168,242 252,288 252,296 168,250" fill="#CBD5E1" />
            <polygon points="338,242 252,288 252,296 338,250" fill="#94A3B8" />
            {/* Table Legs */}
            <line x1="252" y1="294" x2="252" y2="336" stroke="#3B82F6" strokeWidth="5" strokeLinecap="round" />
            <line x1="184" y1="256" x2="184" y2="298" stroke="#60A5FA" strokeWidth="4" strokeLinecap="round" />
            <line x1="322" y1="256" x2="322" y2="298" stroke="#60A5FA" strokeWidth="4" strokeLinecap="round" />

            {/* Cyan Hologram Pad & Monitor on Table */}
            <polygon points="222,226 252,210 282,226 252,242" fill="#67E8F9" fillOpacity="0.7" />
            <polygon points="262,214 296,196 296,224 262,242" fill="#3B82F6" stroke="#1D4ED8" strokeWidth="1.5" />

            {/* Left Foreground Person (Blue Shirt & Chair) */}
            <g transform="translate(154, 212)">
              <path d="M18 36 C18 22 44 22 46 38 L44 74 H18 V36 Z" fill="#3B82F6" />
              <circle cx="30" cy="18" r="10" fill="#FDBA8C" />
              <path d="M20 17 C20 6 40 6 40 18 Z" fill="#1E293B" />
              {/* Blue Office Chair */}
              <rect x="4" y="34" width="24" height="34" rx="6" fill="#2563EB" />
              <line x1="16" y1="68" x2="16" y2="96" stroke="#1E3A8A" strokeWidth="4" />
              <line x1="4" y1="98" x2="28" y2="94" stroke="#1E3A8A" strokeWidth="3.5" strokeLinecap="round" />
            </g>

            {/* Right Foreground Person (Light Blue Shirt & Chair) */}
            <g transform="translate(284, 206)">
              <path d="M12 36 C14 22 40 22 42 38 L40 74 H12 V36 Z" fill="#BFDBFE" />
              <circle cx="26" cy="18" r="10" fill="#FDBA8C" />
              <path d="M16 17 C16 6 36 6 36 18 Z" fill="#1E293B" />
              {/* Blue Office Chair */}
              <rect x="28" y="38" width="24" height="34" rx="6" fill="#2563EB" />
              <line x1="40" y1="72" x2="40" y2="100" stroke="#1E3A8A" strokeWidth="4" />
              <line x1="28" y1="100" x2="52" y2="96" stroke="#1E3A8A" strokeWidth="3.5" strokeLinecap="round" />
            </g>

            {/* Decorative Blue Cylinders & Potted Plant */}
            <ellipse cx="116" cy="276" rx="11" ry="5" fill="#93C5FD" />
            <rect x="105" y="276" width="22" height="18" rx="4" fill="#BFDBFE" />
            <path d="M116 274 L108 256 M116 274 L116 252 M116 274 L125 256" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />

            <ellipse cx="232" cy="336" rx="13" ry="5" fill="#60A5FA" />
            <rect x="219" y="336" width="26" height="20" rx="4" fill="#3B5BFD" />

            <ellipse cx="386" cy="262" rx="12" ry="5" fill="#60A5FA" />
            <rect x="374" y="262" width="24" height="18" rx="4" fill="#4F46E5" />
          </motion.g>
        </svg>
      </div>
    </motion.div>
  );
}

/**
 * ============================================================================
 * SCENE 4: CONNECTED DIGITAL ECOSYSTEM (Image 4)
 * Central isometric tablet hub emerges, circuit pathways illuminate, floating
 * screens & lightbulb pop in, and team nodes work around the ecosystem.
 * ============================================================================
 */
function SceneDigitalEcosystem() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.45 }}
      className="relative w-full h-full flex flex-col items-center justify-center px-6 py-8 select-none"
    >
      <motion.div
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.1 }}
        className="text-center max-w-[390px] mb-2 z-20"
      >
        <span className="inline-block px-3 py-1 rounded-full bg-[#DBEAFE] text-[#1D4ED8] text-[11px] font-semibold mb-2">
          Connected workspace
        </span>
        <h2 className="text-[21px] sm:text-[24px] font-bold text-[#1E293B] leading-snug">
          Keep your projects and team work{' '}
          <span className="text-[#1D4ED8]">in sync automatically</span>
        </h2>
      </motion.div>

      {/* Rich Blue Isometric Ecosystem Card */}
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.45, delay: 0.15 }}
        className="relative w-full max-w-[460px] h-[350px] rounded-[28px] bg-gradient-to-br from-[#2B6CB0] via-[#3182CE] to-[#4299E1] shadow-[0_24px_48px_rgba(37,99,235,0.24)] overflow-hidden p-3"
      >
        <svg viewBox="0 0 460 350" className="w-full h-full">
          {/* 1. Isometric White Circuit Grid Lines */}
          <motion.g
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            stroke="white"
            strokeOpacity="0.65"
            strokeWidth="2"
            fill="none"
          >
            <path d="M110 150 L185 190 M135 125 L210 165 M95 220 L170 180" />
            <path d="M295 155 L365 118 M315 190 L385 228 M275 235 L335 270" />
            <path d="M150 250 L215 215 M175 275 L240 240" />
          </motion.g>

          {/* 2. Central Giant Isometric Tablet Hub */}
          <motion.g
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 140, delay: 0.2 }}
          >
            <polygon
              points="135,195 230,142 335,198 240,252"
              fill="#1E3A8A"
            />
            <polygon
              points="135,188 230,135 335,191 240,245"
              fill="#3B82F6"
              stroke="white"
              strokeWidth="2"
            />
            {/* Tablet White Screen */}
            <polygon
              points="152,188 230,145 318,191 240,235"
              fill="#F8FAFC"
            />
            {/* App Tiles Inside Tablet */}
            <polygon points="184,185 212,170 232,181 204,196" fill="#3B82F6" />
            <polygon points="218,167 244,153 264,164 238,178" fill="#60A5FA" />
            <polygon points="212,201 240,186 260,197 232,212" fill="#2563EB" />
            <polygon points="246,183 272,169 292,180 266,194" fill="#93C5FD" />
          </motion.g>

          {/* 3. Standing Person Node on Central Tablet */}
          <motion.g
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: [0, -3, 0], opacity: 1 }}
            transition={{
              opacity: { delay: 0.5 },
              y: { duration: 2.5, repeat: Infinity, ease: 'easeInOut' },
            }}
            transform="translate(268, 128)"
          >
            <rect x="6" y="34" width="12" height="28" rx="3" fill="#0F172A" />
            <rect x="4" y="16" width="16" height="20" rx="5" fill="#60A5FA" />
            <circle cx="12" cy="9" r="6" fill="#FDBA8C" />
            <path d="M6 8 C6 2 18 2 18 8 Z" fill="#0F172A" />
          </motion.g>

          {/* 4. Floating Left Smartphone & Social Feed Window */}
          <motion.g
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: [0, -5, 0] }}
            transition={{
              opacity: { delay: 0.4 },
              y: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
            }}
          >
            {/* Left Phone */}
            <g transform="translate(22, 32) skewY(-24)">
              <rect width="48" height="84" rx="8" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="2" />
              <rect x="6" y="14" width="36" height="14" rx="3" fill="#3B82F6" />
              <rect x="6" y="34" width="36" height="14" rx="3" fill="#93C5FD" />
              <rect x="6" y="54" width="36" height="14" rx="3" fill="#DBEAFE" />
            </g>

            {/* Second Floating Window */}
            <g transform="translate(124, 14) skewY(-22)">
              <rect width="68" height="92" rx="8" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="1.5" />
              <circle cx="16" cy="24" r="8" fill="#3B82F6" />
              <rect x="30" y="18" width="30" height="10" rx="3" fill="#CBD5E1" />
              <circle cx="16" cy="48" r="8" fill="#60A5FA" />
              <rect x="30" y="42" width="30" height="10" rx="3" fill="#CBD5E1" />
            </g>
          </motion.g>

          {/* 5. Glowing Idea Lightbulb (Top Center-Right) */}
          <motion.g
            initial={{ scale: 0, opacity: 0 }}
            animate={{
              scale: [1, 1.1, 1],
              opacity: 1,
            }}
            transition={{
              opacity: { delay: 0.65 },
              scale: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
            }}
            transform="translate(274, 14)"
          >
            <circle cx="16" cy="16" r="18" fill="#FDE047" fillOpacity="0.3" />
            <circle cx="16" cy="15" r="12" fill="#FACC15" />
            <rect x="11" y="25" width="10" height="6" rx="2" fill="#E2E8F0" />
          </motion.g>

          {/* 6. Large Desktop Monitor (Top Right) */}
          <motion.g
            initial={{ opacity: 0, x: 25 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', delay: 0.55 }}
            transform="translate(328, 18) skewY(24)"
          >
            <rect width="108" height="74" rx="8" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="2.5" />
            <rect x="8" y="12" width="92" height="52" rx="4" fill="#EFF6FF" />
            <rect x="16" y="20" width="24" height="18" rx="3" fill="#3B82F6" />
            <rect x="46" y="24" width="22" height="14" rx="3" fill="#60A5FA" />
            <rect x="74" y="28" width="20" height="18" rx="3" fill="#2563EB" />
          </motion.g>

          {/* 7. Bottom Left & Right Workstation Nodes */}
          <motion.g
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
          >
            {/* Bottom Left Desk & Student */}
            <polygon points="18,275 88,238 158,276 88,314" fill="#1E3A8A" />
            <polygon points="18,275 88,314 88,345 18,306" fill="#172554" />
            <rect x="86" y="232" width="38" height="28" rx="3" transform="skewY(22)" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="1.5" />
            <circle cx="48" cy="264" r="7" fill="#FDBA8C" />
            <rect x="38" y="272" width="20" height="26" rx="5" fill="#0F172A" />

            {/* Bottom Center-Right Monitor & Student */}
            <rect x="242" y="256" width="54" height="38" rx="4" transform="skewY(-22)" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="2" />
            <circle cx="322" cy="272" r="7" fill="#FDBA8C" />
            <rect x="313" y="280" width="18" height="36" rx="4" fill="#0F172A" />

            {/* Right Woman Working on Screen */}
            <rect x="358" y="192" width="74" height="50" rx="5" transform="skewY(24)" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="2" />
            <circle cx="398" cy="228" r="7" fill="#FDBA8C" />
            <path d="M388 236 H408 L412 264 H384 Z" fill="#0F172A" />
          </motion.g>
        </svg>
      </motion.div>
    </motion.div>
  );
}

/**
 * ============================================================================
 * SCENE 5: VECTOR TEAM DISCUSSION & CHAT WINDOW (Image 5)
 * Browser window enters, chat bubble & attachment card pop in, and the three
 * illustrated teammates animate with conversational gestures.
 * ============================================================================
 */
function SceneVectorCollaboration() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.45 }}
      className="relative w-full h-full flex flex-col items-center justify-center px-6 py-8 select-none"
    >
      <motion.div
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.1 }}
        className="text-center max-w-[390px] mb-3 z-20"
      >
        <span className="inline-block px-3 py-1 rounded-full bg-[#F3E8FF] text-[#6D28D9] text-[11px] font-semibold mb-2">
          Team discussions
        </span>
        <h2 className="text-[21px] sm:text-[24px] font-bold text-[#1E293B] leading-snug">
          Share updates and files with{' '}
          <span className="text-[#6347D1]">your teammates</span>
        </h2>
      </motion.div>

      <div className="relative w-full max-w-[470px] h-[340px] flex items-center justify-center">
        <svg viewBox="0 0 480 340" className="w-full h-full overflow-visible">
          {/* 1. Background Browser Window Frame */}
          <motion.g
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 130, delay: 0.15 }}
          >
            <rect
              x="66"
              y="22"
              width="348"
              height="218"
              rx="14"
              fill="white"
              stroke="#C7C9E2"
              strokeWidth="2.5"
            />
            {/* Browser Top Bar */}
            <line x1="66" y1="46" x2="414" y2="46" stroke="#C7C9E2" strokeWidth="2.5" />
            <circle cx="84" cy="34" r="4" fill="#A5A8CE" />
            <circle cx="98" cy="34" r="4" fill="#A5A8CE" />
            <circle cx="112" cy="34" r="4" fill="#A5A8CE" />
            {/* Vertical Column Divider */}
            <line x1="270" y1="46" x2="270" y2="240" stroke="#C7C9E2" strokeWidth="2" />
          </motion.g>

          {/* 2. Left Avatar & Chat Speech Bubble Pop-In */}
          <motion.g
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 180, delay: 0.35 }}
          >
            {/* Circular Avatar */}
            <circle cx="110" cy="84" r="24" fill="#E0E4F8" />
            <path d="M94 102 C96 92 124 92 126 102" fill="#5B46D6" />
            <circle cx="110" cy="81" r="9" fill="#FDBA8C" />
            <path d="M100 82 C100 68 120 68 120 84 Z" fill="#231F42" />

            {/* Speech Bubble */}
            <path
              d="M150 64 H246 C253 64 258 69 258 76 V98 C258 105 253 110 246 110 H164 L150 120 V64 Z"
              fill="white"
              stroke="#A5A8CE"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <line x1="166" y1="81" x2="232" y2="81" stroke="#A5A8CE" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="166" y1="93" x2="214" y2="93" stroke="#A5A8CE" strokeWidth="3.5" strokeLinecap="round" />
          </motion.g>

          {/* 3. Paperclip Attachment Card & Right Feed Items */}
          <motion.g
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, delay: 0.5 }}
          >
            {/* Paperclip Box */}
            <rect
              x="112"
              y="130"
              width="94"
              height="40"
              rx="6"
              fill="white"
              stroke="#A5A8CE"
              strokeWidth="2"
            />
            <path
              d="M132 140 V156 A5 5 0 0 0 142 156 V142 A3 3 0 0 0 136 142 V154"
              stroke="#A5A8CE"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
            />
            <line x1="154" y1="145" x2="192" y2="145" stroke="#A5A8CE" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="154" y1="155" x2="182" y2="155" stroke="#A5A8CE" strokeWidth="3.5" strokeLinecap="round" />

            {/* Right Column Purple Message Icon & Skeletons */}
            <rect x="286" y="62" width="32" height="26" rx="6" fill="#5B46D6" />
            <polygon points="294,88 302,88 294,95" fill="#5B46D6" />
            <line x1="293" y1="71" x2="311" y2="71" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="293" y1="78" x2="306" y2="78" stroke="white" strokeWidth="2.2" strokeLinecap="round" />

            <line x1="330" y1="66" x2="398" y2="66" stroke="#D5D7EE" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="330" y1="77" x2="386" y2="77" stroke="#D5D7EE" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="330" y1="88" x2="368" y2="88" stroke="#D5D7EE" strokeWidth="3.5" strokeLinecap="round" />

            {/* Second Avatar in Right Column */}
            <circle cx="302" cy="130" r="15" fill="#E0E4F8" />
            <circle cx="302" cy="128" r="6" fill="#FDBA8C" />
            <path d="M295 129 C295 120 309 120 309 129 Z" fill="#231F42" />
            <line x1="326" y1="124" x2="394" y2="124" stroke="#D5D7EE" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="326" y1="135" x2="378" y2="135" stroke="#D5D7EE" strokeWidth="3.5" strokeLinecap="round" />
          </motion.g>

          {/* 4. Left Character (Orange Sweater Pointing) */}
          <motion.g
            initial={{ opacity: 0, x: -35 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 130, delay: 0.55 }}
          >
            {/* Torso */}
            <path
              d="M12 296 C10 236 26 202 58 198 H88 C116 202 128 232 132 296 H12 Z"
              fill="#FF9824"
            />
            {/* Neck & Head */}
            <rect x="58" y="176" width="22" height="26" rx="10" fill="#B5734C" />
            <rect x="50" y="132" width="44" height="52" rx="22" fill="#C68259" />
            {/* Curly Hair */}
            <path
              d="M44 156 C38 134 56 118 78 122 C96 124 102 138 94 148 C80 144 64 144 44 156 Z"
              fill="#231F42"
            />
            {/* Eyes & Smile */}
            <circle cx="76" cy="154" r="2.2" fill="#231F42" />
            <circle cx="88" cy="154" r="2.2" fill="#231F42" />
            <path d="M78 167 Q83 172 88 166" stroke="#231F42" strokeWidth="2.2" fill="none" strokeLinecap="round" />

            {/* Animated Pointing Hand */}
            <motion.g
              animate={{ rotate: [0, -5, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '104px 255px' }}
            >
              <path
                d="M94 256 L138 224 L156 204 C160 200 165 204 161 209 L146 226 L154 234 L138 256 Z"
                fill="#C68259"
              />
            </motion.g>
          </motion.g>

          {/* 5. Center Character (Purple Shirt with Laptop) */}
          <motion.g
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 130, delay: 0.7 }}
          >
            {/* Dark Hair Back */}
            <path
              d="M204 166 C204 130 268 130 272 168 L280 204 C260 212 212 212 198 202 L204 166 Z"
              fill="#231F42"
            />
            {/* Purple Shirt */}
            <path
              d="M174 296 C176 234 196 206 236 206 C276 206 296 234 302 296 H174 Z"
              fill="#5B46D6"
            />
            {/* Face */}
            <rect x="216" y="144" width="40" height="48" rx="20" fill="#FDBA8C" />
            <path d="M214 162 C222 146 248 146 258 164 C248 156 226 156 214 162 Z" fill="#231F42" />
            <circle cx="226" cy="164" r="2.2" fill="#231F42" />
            <circle cx="240" cy="164" r="2.2" fill="#231F42" />
            <path d="M228 176 Q233 181 239 176" stroke="#231F42" strokeWidth="2.2" fill="none" strokeLinecap="round" />

            {/* Purple Laptop */}
            <polygon points="154,246 266,246 276,296 164,296" fill="#4C38BD" />
            <circle cx="215" cy="270" r="6" fill="#8B7AE8" />
            <rect x="164" y="292" width="116" height="5" rx="2.5" fill="#2E2278" />
          </motion.g>

          {/* 6. Right Character (Yellow Sweater Holding Document) */}
          <motion.g
            initial={{ opacity: 0, x: 35 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 130, delay: 0.85 }}
          >
            {/* Bun & Dark Hair */}
            <circle cx="418" cy="112" r="16" fill="#231F42" />
            <path d="M364 134 C366 104 414 104 416 138 L412 162 H366 Z" fill="#231F42" />
            {/* Yellow Top */}
            <path
              d="M342 266 C346 204 366 174 396 174 C432 174 452 206 456 266 H342 Z"
              fill="#FBC02D"
            />
            <rect x="354" y="264" width="84" height="32" fill="#231F42" />
            {/* Face */}
            <rect x="366" y="122" width="38" height="46" rx="19" fill="#FDBA8C" />
            <circle cx="374" cy="142" r="2.2" fill="#231F42" />
            <circle cx="386" cy="142" r="2.2" fill="#231F42" />
            <path d="M375 154 Q380 159 385 154" stroke="#231F42" strokeWidth="2.2" fill="none" strokeLinecap="round" />

            {/* White Paper Sheet */}
            <polygon points="344,226 392,226 404,272 356,272" fill="#F1F5F9" />

            {/* Left Expressive Gesture Hand */}
            <motion.g
              animate={{ rotate: [0, 6, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '344px 232px' }}
            >
              <path
                d="M344 234 L314 214 L302 200 C299 196 304 192 308 196 L322 208 L348 220 Z"
                fill="#FDBA8C"
              />
            </motion.g>
          </motion.g>

          {/* Ground Baseline */}
          <line x1="12" y1="296" x2="468" y2="296" stroke="#231F42" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
    </motion.div>
  );
}

/**
 * ============================================================================
 * myEdlinks Brand Logo Component
 * ============================================================================
 */
function ProCollabLogo() {
  return (
    <img src="/logo.png" alt="ProCollab" className="h-12 w-auto max-w-[240px] object-contain" />
  );
}

const SCENES = [
  { id: 0, label: 'Online collaboration', component: SceneOnlineLearning },
  { id: 1, label: 'Task workflow', component: SceneIsometricKanban },
  { id: 2, label: 'Team workspace', component: SceneTeamHolograms },
  { id: 3, label: 'Connected projects', component: SceneDigitalEcosystem },
  { id: 4, label: 'Team discussions', component: SceneVectorCollaboration },
];

export default function ProvidedLogin({ register = false }) {
  const { user, loading: authLoading, login, register: signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/app';
  // Login Form States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [isRegisterMode, setIsRegisterMode] = useState(register);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);

  // GIF-Style Continuous Illustration Loop States
  const [activeScene, setActiveScene] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [replayKey, setReplayKey] = useState(0);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // Auto-advance through all 5 illustrated scenes continuously like an animated GIF
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setActiveScene((prev) => (prev + 1) % SCENES.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [isPlaying, activeScene]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return showToast('Enter your email and password.');
    if (isRegisterMode && (!firstName.trim() || !lastName.trim() || !organizationName.trim())) return showToast('Complete all required fields.');
    if (isRegisterMode && password !== passwordConfirm) return showToast('Passwords do not match.');
    if (isRegisterMode && !acceptTerms) return showToast('Accept the Terms & Conditions and Privacy Policy to continue.');
    setBusy(true);
    try {
      if (isRegisterMode) {
        await signup({ first_name: firstName.trim(), last_name: lastName.trim(), organization_name: organizationName.trim(), email: email.trim(), password, password_confirm: passwordConfirm, accept_terms: acceptTerms });
        setIsRegisterMode(false);
        setPassword('');
        setPasswordConfirm('');
        showToast('Your account is ready. Sign in to continue.');
      } else {
        const profile = await login({ email: email.trim(), password });
        if (profile?.password_change_required) {
          navigate('/force-change-password', { replace: true });
          return;
        }
        showToast(`Welcome back${profile?.first_name ? `, ${profile.first_name}` : ''}!`);
        const target = profile?.is_superuser
          ? (typeof from === 'string' && from.startsWith('/super-admin') ? from : '/super-admin/dashboard')
          : from;
        navigate(target, { replace: true });
      }
    } catch (err) {
      showToast(errorMessage(err, isRegisterMode ? 'Unable to create your account.' : 'Unable to sign in. Check your details and try again.'));
    } finally {
      setBusy(false);
    }
  };

  if (!authLoading && user) return <Navigate to={user.is_superuser ? '/super-admin/dashboard' : from} replace />;

  const CurrentSceneComponent = SCENES[activeScene].component;

  return (
    <div className="min-h-screen w-full bg-white text-[#1E293B] grid grid-cols-1 lg:grid-cols-12 font-sans antialiased overflow-x-hidden">
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-[#1E293B] text-white text-xs sm:text-sm font-medium px-5 py-2.5 rounded-full shadow-xl"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          LEFT COLUMN: myEdlinks AUTHENTICATION FORM
      ==================================================================== */}
      <section className="lg:col-span-6 relative bg-white flex flex-col justify-center items-center px-6 sm:px-12 md:px-16 py-10 min-h-screen">
        {/* Top-Right Decorative Diagonal Lines (from reference) */}
        <div className="hidden sm:flex items-center gap-2 absolute top-0 right-4 pointer-events-none opacity-45">
          {[...Array(7)].map((_, idx) => (
            <div
              key={idx}
              className="w-[1.5px] h-7 bg-[#94A3B8] -rotate-[32deg] origin-top"
            />
          ))}
        </div>

        {/* Bottom-Right Decorative Arc & Blue Dot (from reference) */}
        <div className="hidden sm:block absolute bottom-0 right-0 w-24 h-24 pointer-events-none overflow-hidden">
          <div className="w-28 h-28 rounded-full border border-[#F59E0B]/60 translate-x-10 translate-y-10" />
          <div className="w-4 h-4 rounded-full bg-[#1A73E8] absolute bottom-6 right-5" />
        </div>

        {/* Form Card Content */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-[390px]"
        >
          {/* Brand Logo */}
          <div className="flex justify-center mb-5">
            <ProCollabLogo />
          </div>

          {/* Heading & Subheading */}
          <div className="text-center mb-7">
              <h1 className="text-[24px] sm:text-[26px] font-bold text-[#1E293B] tracking-[-0.015em]">
              {isRegisterMode ? 'Create your ProCollab account' : 'Welcome back'}
            </h1>
            <p className="text-[13px] text-[#64748B] mt-1.5">
              {isRegisterMode ? 'Already have an account? ' : 'New to ProCollab? '}
              <button
                type="button"
                onClick={() => setIsRegisterMode((value) => !value)}
                className="text-[#1A73E8] font-medium underline underline-offset-2 hover:text-[#1557B0] cursor-pointer"
              >
                {isRegisterMode ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {isRegisterMode ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" placeholder="First name" aria-label="First name" className="w-full h-[46px] px-4 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all" />
                  <input required value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" placeholder="Last name" aria-label="Last name" className="w-full h-[46px] px-4 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all" />
                </div>
                <input required value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} autoComplete="organization" placeholder="Organization name" aria-label="Organization name" className="w-full h-[46px] px-4 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all" />
              </>
            ) : null}
            {/* Email Input */}
            <div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@example.com"
                className="w-full h-[46px] px-4 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all"
              />
            </div>

            {/* Password Input */}
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isRegisterMode ? 'new-password' : 'current-password'}
                minLength={isRegisterMode ? 10 : undefined}
                placeholder={isRegisterMode ? 'At least 10 characters' : 'Enter your password'}
                className="w-full h-[46px] pl-4 pr-11 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E293B] p-1 cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showPassword ? (
                  <Eye className="w-[18px] h-[18px]" />
                ) : (
                  <EyeOff className="w-[18px] h-[18px]" />
                )}
              </button>
            </div>

            {/* Primary sign-in button */}
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              type="submit"
              disabled={busy}
              className="w-full h-[46px] rounded-[8px] bg-[#1976D2] hover:bg-[#1565C0] disabled:opacity-60 text-white text-[14px] font-semibold shadow-[0_6px_16px_rgba(25,118,210,0.25)] transition-colors cursor-pointer"
            >
              {busy ? 'Please wait...' : isRegisterMode ? 'Create account' : 'Sign in'}
            </motion.button>

            {isRegisterMode ? (
              <>
                <input required type={showPassword ? 'text' : 'password'} value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} autoComplete="new-password" minLength={10} placeholder="Confirm password" aria-label="Confirm password" className="w-full h-[46px] px-4 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all" />
                <label className="flex items-start gap-2 text-[12px] leading-5 text-[#64748B]"><input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} className="mt-1 accent-[#1976D2]" /><span>I agree to the <Link to="/terms" className="text-[#1A73E8] underline">Terms & Conditions</Link> and <Link to="/privacy" className="text-[#1A73E8] underline">Privacy Policy</Link>.</span></label>
              </>
            ) : null}

            {/* Forgot Password Link */}
            {!isRegisterMode && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => navigate('/forgot-password')}
                  className="text-[12.5px] font-medium text-[#1A73E8] underline underline-offset-2 hover:text-[#1557B0] cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            )}
          </form>

          {/* Social Login Section */}
          <div className="mt-5">
            <p className="text-[12px] text-[#64748B] mb-3">
              Or continue with
            </p>
            <div className="grid grid-cols-3 gap-3">
              {/* Facebook */}
              <button
                type="button"
              onClick={() => showToast('Facebook sign-in is not configured for this workspace.')}
                className="h-[42px] rounded-[8px] border border-[#CBD5E1] hover:bg-[#F8FAFC] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Login with Facebook"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <rect width="24" height="24" rx="4" fill="#1877F2" />
                  <path
                    fill="white"
                    d="M16.5 12.68l.42-2.74h-2.63V8.16c0-.75.37-1.48 1.55-1.48h1.2V4.35s-1.09-.19-2.13-.19c-2.17 0-3.59 1.32-3.59 3.7v2.08H8.91v2.74h2.41V20h2.97v-7.32h2.21z"
                  />
                </svg>
              </button>

              {/* Google */}
              <button
                type="button"
              onClick={() => showToast('Google sign-in is not configured for this workspace.')}
                className="h-[42px] rounded-[8px] border border-[#CBD5E1] hover:bg-[#F8FAFC] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Login with Google"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.275c0-.85-.075-1.675-.215-2.475H12v4.68h6.445c-.28 1.49-1.125 2.755-2.395 3.605v2.995h3.875c2.265-2.085 3.565-5.155 3.565-8.805z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.955-1.075 7.94-2.91l-3.875-2.995c-1.075.72-2.45 1.15-4.065 1.15-3.125 0-5.77-2.11-6.715-4.945H1.28v3.09C3.255 21.31 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.285 14.3c-.24-.72-.38-1.49-.38-2.3s.14-1.58.38-2.3V6.61H1.28C.465 8.235 0 10.065 0 12s.465 3.765 1.28 5.39l4.005-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.755c1.76 0 3.34.605 4.585 1.795l3.435-3.435C17.95 1.19 15.235 0 12 0 7.31 0 3.255 2.69 1.28 6.61l4.005 3.09c.945-2.835 3.59-4.945 6.715-4.945z"
                  />
                </svg>
              </button>

              {/* Apple */}
              <button
                type="button"
              onClick={() => showToast('Apple sign-in is not configured for this workspace.')}
                className="h-[42px] rounded-[8px] border border-[#CBD5E1] hover:bg-[#F8FAFC] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Login with Apple"
              >
                <svg className="w-5 h-5 fill-black" viewBox="0 0 24 24">
                  <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                </svg>
              </button>
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] my-5" />

          {/* Remember Device Checkbox */}
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <button
              type="button"
              role="checkbox"
              aria-checked={rememberDevice}
              onClick={() => setRememberDevice(!rememberDevice)}
              className={`w-[18px] h-[18px] rounded-[4px] flex items-center justify-center transition-colors ${
                rememberDevice
                  ? 'bg-[#1976D2] text-white'
                  : 'border border-[#CBD5E1] bg-white'
              }`}
            >
              {rememberDevice && <Check className="w-3.5 h-3.5 stroke-[3]" />}
            </button>
            <span className="text-[13px] text-[#334155]">
              Remember this device
            </span>
          </label>

          {/* Terms & Privacy Notice */}
          <p className="text-[11.5px] leading-[1.6] text-[#64748B] mt-5">
            By continuing, you agree to our{' '}
            <Link to="/terms" className="text-[#1A73E8] underline underline-offset-2">Terms & Conditions</Link>{' '}
            and{' '}
            <Link to="/privacy" className="text-[#1A73E8] underline underline-offset-2">Privacy Policy</Link>.
          </p>
        </motion.div>
      </section>

      {/* ====================================================================
          RIGHT COLUMN: GIF-STYLE CONTINUOUS ANIMATED ILLUSTRATIONS STAGE
          Displays all 5 uploaded illustrations with staggered component
          entrances, smooth looping motion, and interactive scene controls.
      ==================================================================== */}
      <section className="lg:col-span-6 relative bg-gradient-to-b from-[#F4F8FD] via-[#EBF2FB] to-[#E2ECFA] border-t lg:border-t-0 lg:border-l border-[#E2E8F0] flex flex-col justify-between min-h-[540px] lg:min-h-screen overflow-hidden">
        {/* Subtle Animated Ambient Glow Orbs */}
        <motion.div
          animate={{ scale: [1, 1.15, 1], opacity: [0.35, 0.55, 0.35] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-20 -right-20 w-80 h-80 rounded-full bg-[#BFDBFE] blur-3xl pointer-events-none"
        />
        <motion.div
          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
          className="absolute -bottom-24 -left-20 w-80 h-80 rounded-full bg-[#C7D2FE] blur-3xl pointer-events-none"
        />

        {/* Top Live GIF Playback Status Pill */}
        <div className="relative z-30 pt-5 px-6 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/85 backdrop-blur-xs border border-white shadow-xs text-[11.5px] font-semibold text-[#334155]">
            <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
            <span>
              Scene {activeScene + 1}/{SCENES.length}: {SCENES[activeScene].label}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setReplayKey((k) => k + 1)}
              className="p-2 rounded-full bg-white/85 hover:bg-white text-[#475569] shadow-xs border border-white transition-colors cursor-pointer"
              title="Replay scene animation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              className="p-2 rounded-full bg-white/85 hover:bg-white text-[#475569] shadow-xs border border-white transition-colors cursor-pointer"
              title={isPlaying ? 'Pause GIF loop' : 'Play GIF loop'}
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Center Animated Stage */}
        <div className="relative flex-1 flex items-center justify-center z-20">
          <AnimatePresence mode="wait">
            <CurrentSceneComponent key={`${activeScene}-${replayKey}`} />
          </AnimatePresence>
        </div>

        {/* Bottom Scene Switcher Pills & Progress Bar */}
        <div className="relative z-30 pb-6 px-6 flex flex-col items-center gap-3">
          {/* Scene Selector Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 bg-white/80 backdrop-blur-xs p-1.5 rounded-full border border-white shadow-sm">
            {SCENES.map((scene, idx) => {
              const isCurrent = activeScene === idx;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => {
                    setActiveScene(idx);
                    setReplayKey((k) => k + 1);
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-[#1976D2] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  {scene.label}
                </button>
              );
            })}
          </div>

          {/* Animated Progress Indicator Bar */}
          {isPlaying && (
            <div className="w-48 h-1 rounded-full bg-white/70 overflow-hidden">
              <motion.div
                key={`progress-${activeScene}-${replayKey}`}
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 5.2, ease: 'linear' }}
                className="h-full bg-[#1976D2] rounded-full"
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
