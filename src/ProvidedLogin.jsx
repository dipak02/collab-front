import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { errorMessage } from './lib/format';
import { useTheme } from './components/ui';
import api from './lib/api';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Moon,
  Sun,
} from 'lucide-react';

/**
 * ============================================================================
 * SCENE 1: TEAM DISCUSSIONS & COLLABORATION (Uploaded Image 1)
 * Browser window enters, chat bubble & attachment card pop in, and three
 * illustrated teammates animate with conversational gestures on a clean baseline.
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
        <h2 className="text-[21px] sm:text-[24px] font-bold text-[#1E293B] leading-snug dark:text-slate-100">
          Share updates and files with{' '}
          <span className="text-[#5B46D6] dark:text-violet-300">your teammates</span>
        </h2>
      </motion.div>

      <div className="relative w-full max-w-[480px] h-[340px] flex items-center justify-center">
        <svg viewBox="0 0 480 320" className="w-full h-full overflow-visible">
          <defs>
            <filter id="softCardShadow" x="-10%" y="-10%" width="120%" height="130%">
              <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#1E293B" floodOpacity="0.06" />
            </filter>
          </defs>

          {/* 1. Background Browser Window Frame */}
          <motion.g
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 130, damping: 18, delay: 0.1 }}
            filter="url(#softCardShadow)"
          >
            <rect
              x="74"
              y="18"
              width="338"
              height="214"
              rx="14"
              fill="#FFFFFF"
              stroke="#B9BCDC"
              strokeWidth="2.5"
            />
            {/* Browser Header Bar */}
            <path
              d="M74 32 C74 24.3 80.3 18 88 18 H398 C405.7 18 412 24.3 412 32 V44 H74 V32 Z"
              fill="#F4F5FB"
            />
            <line x1="74" y1="44" x2="412" y2="44" stroke="#B9BCDC" strokeWidth="2.2" />
            <circle cx="92" cy="31" r="3.5" fill="#9AA0CA" />
            <circle cx="105" cy="31" r="3.5" fill="#9AA0CA" />
            <circle cx="118" cy="31" r="3.5" fill="#9AA0CA" />
            {/* Vertical Column Divider & Right Horizontal Divider */}
            <line x1="274" y1="44" x2="274" y2="232" stroke="#C5C8E4" strokeWidth="2" />
            <line x1="274" y1="106" x2="412" y2="106" stroke="#C5C8E4" strokeWidth="1.8" />
          </motion.g>

          {/* 2. Left Pane: Avatar + Speech Bubble */}
          <motion.g
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 170, delay: 0.25 }}
          >
            <circle cx="116" cy="82" r="24" fill="#E3E6F8" />
            <clipPath id="avatarClip1">
              <circle cx="116" cy="82" r="24" />
            </clipPath>
            <g clipPath="url(#avatarClip1)">
              <path d="M97 104 C99 90 133 90 135 104 V110 H97 Z" fill="#5B46D6" />
              <path d="M103 74 C103 60 129 60 129 74 L131 92 H101 Z" fill="#231F42" />
              <rect x="112" y="83" width="8" height="8" rx="4" fill="#FDBA8C" />
              <rect x="107" y="67" width="18" height="20" rx="9" fill="#FDBA8C" />
              <path d="M106 75 C110 66 122 66 126 75 C121 71 111 71 106 75 Z" fill="#231F42" />
              <circle cx="113" cy="76" r="1.3" fill="#231F42" />
              <circle cx="119" cy="76" r="1.3" fill="#231F42" />
              <path d="M114 81 Q116 83 119 81" stroke="#231F42" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            </g>

            {/* Speech Bubble */}
            <path
              d="M154 60 H248 C255 60 260 65 260 72 V94 C260 101 255 106 248 106 H168 L154 117 V60 Z"
              fill="#FFFFFF"
              stroke="#A3A7CF"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <line x1="170" y1="77" x2="236" y2="77" stroke="#B7BBE0" strokeWidth="4" strokeLinecap="round" />
            <line x1="170" y1="89" x2="218" y2="89" stroke="#C9CCE8" strokeWidth="4" strokeLinecap="round" />
          </motion.g>

          {/* 3. Left Pane: Paperclip Card & Right Pane Feed */}
          <motion.g
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.38 }}
          >
            {/* Paperclip Attachment Card */}
            <rect
              x="116"
              y="128"
              width="128"
              height="40"
              rx="6"
              fill="#FFFFFF"
              stroke="#A3A7CF"
              strokeWidth="2"
            />
            <path
              d="M135 138 V154 A5.5 5.5 0 0 0 146 154 V140 A3.2 3.2 0 0 0 139.5 140 V152"
              stroke="#9498C4"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
            />
            <line x1="160" y1="143" x2="226" y2="143" stroke="#B7BBE0" strokeWidth="4" strokeLinecap="round" />
            <line x1="160" y1="154" x2="206" y2="154" stroke="#CFD2EB" strokeWidth="4" strokeLinecap="round" />

            {/* Decorative lines below the card */}
            <line x1="116" y1="184" x2="188" y2="184" stroke="#DCE0F3" strokeWidth="4" strokeLinecap="round" />
            <line x1="116" y1="196" x2="174" y2="196" stroke="#E5E8F7" strokeWidth="4" strokeLinecap="round" />

            {/* Right Pane Top: Purple Message Badge + decorative lines */}
            <rect x="289" y="60" width="30" height="25" rx="6" fill="#5B46D6" />
            <polygon points="296,85 304,85 296,92" fill="#5B46D6" />
            <line x1="296" y1="69" x2="312" y2="69" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="296" y1="76" x2="308" y2="76" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />

            <line x1="330" y1="64" x2="394" y2="64" stroke="#CED1EC" strokeWidth="3.8" strokeLinecap="round" />
            <line x1="330" y1="75" x2="382" y2="75" stroke="#D9DCF2" strokeWidth="3.8" strokeLinecap="round" />
            <line x1="330" y1="86" x2="366" y2="86" stroke="#E4E6F6" strokeWidth="3.8" strokeLinecap="round" />

            {/* Right Pane Middle: Avatar + Lines */}
            <circle cx="304" cy="132" r="15" fill="#E3E6F8" />
            <path d="M294 143 C296 137 312 137 314 143" fill="#5B46D6" />
            <circle cx="304" cy="130" r="6" fill="#FDBA8C" />
            <path d="M297 130 C297 121 311 121 311 130 Z" fill="#231F42" />
            <line x1="328" y1="124" x2="394" y2="124" stroke="#CED1EC" strokeWidth="3.8" strokeLinecap="round" />
            <line x1="328" y1="135" x2="380" y2="135" stroke="#D9DCF2" strokeWidth="3.8" strokeLinecap="round" />
            <line x1="328" y1="146" x2="364" y2="146" stroke="#E4E6F6" strokeWidth="3.8" strokeLinecap="round" />

            {/* Right Pane Bottom Card */}
            <rect x="289" y="164" width="108" height="30" rx="6" fill="#EAECF9" />
            <line x1="300" y1="175" x2="378" y2="175" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" />
            <line x1="300" y1="184" x2="362" y2="184" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" />
          </motion.g>

          {/* 4. Left Character (Orange Sweater Pointing) */}
          <motion.g
            initial={{ opacity: 0, x: -28 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 130, damping: 16, delay: 0.48 }}
          >
            {/* Orange Sweater Torso */}
            <path
              d="M16 294 C14 234 30 198 62 194 H92 C120 198 134 228 138 294 H16 Z"
              fill="#FF9824"
            />
            <path
              d="M36 294 C42 264 60 248 92 252 L116 294 Z"
              fill="#F08312"
              fillOpacity="0.35"
            />
            {/* Neck & Head */}
            <rect x="64" y="172" width="22" height="26" rx="10" fill="#A66642" />
            <rect x="54" y="128" width="44" height="52" rx="22" fill="#BA7751" />
            {/* Curly Hair */}
            <path
              d="M46 154 C40 132 56 114 78 116 C98 118 106 134 98 144 C82 138 64 140 46 154 Z"
              fill="#231F42"
            />
            <circle cx="52" cy="134" r="9" fill="#231F42" />
            <circle cx="64" cy="122" r="10" fill="#231F42" />
            <circle cx="80" cy="122" r="10" fill="#231F42" />
            {/* Ear */}
            <circle cx="53" cy="156" r="6" fill="#BA7751" />
            {/* Eyes & Smile */}
            <circle cx="78" cy="150" r="2.2" fill="#231F42" />
            <circle cx="90" cy="150" r="2.2" fill="#231F42" />
            <path d="M80 163 Q85 168 90 162" stroke="#231F42" strokeWidth="2.2" fill="none" strokeLinecap="round" />

            {/* Animated Pointing Arm & Hand */}
            <motion.g
              animate={{ rotate: [0, -4, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '104px 256px' }}
            >
              <path
                d="M92 258 L138 222 L158 202 C162 198 167 202 163 207 L146 226 L154 234 L134 260 Z"
                fill="#BA7751"
              />
            </motion.g>
          </motion.g>

          {/* 5. Center Character (Woman in Purple Shirt with Laptop) */}
          <motion.g
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 130, damping: 16, delay: 0.6 }}
          >
            {/* Dark Hair Back */}
            <path
              d="M206 164 C206 128 270 128 274 166 L282 204 C262 212 214 212 200 202 Z"
              fill="#231F42"
            />
            {/* Purple Shirt */}
            <path
              d="M176 294 C178 232 198 204 238 204 C278 204 298 232 304 294 H176 Z"
              fill="#5B46D6"
            />
            {/* Neck & Face */}
            <rect x="228" y="182" width="18" height="24" rx="8" fill="#F2AE7E" />
            <rect x="218" y="142" width="40" height="48" rx="20" fill="#FDBA8C" />
            <path d="M216 160 C224 144 250 144 260 162 C250 154 228 154 216 160 Z" fill="#231F42" />
            <circle cx="228" cy="162" r="2.2" fill="#231F42" />
            <circle cx="242" cy="162" r="2.2" fill="#231F42" />
            <path d="M230 174 Q235 179 241 174" stroke="#231F42" strokeWidth="2.2" fill="none" strokeLinecap="round" />

            {/* Purple Laptop */}
            <polygon points="156,244 268,244 278,292 166,292" fill="#4C38BD" />
            <circle cx="217" cy="268" r="6" fill="#8B7AE8" />
            <rect x="166" y="289" width="122" height="5" rx="2.5" fill="#2E2278" />
          </motion.g>

          {/* 6. Right Character (Woman in Mustard-Yellow Cardigan Holding Paper) */}
          <motion.g
            initial={{ opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 130, damping: 16, delay: 0.72 }}
          >
            {/* Top Bun & Dark Hair */}
            <circle cx="422" cy="110" r="16" fill="#231F42" />
            <path d="M368 132 C370 102 418 102 420 136 L416 160 H370 Z" fill="#231F42" />
            {/* Dark Skirt / Trousers Base */}
            <rect x="356" y="262" width="84" height="32" fill="#231F42" />
            {/* Yellow Cardigan */}
            <path
              d="M344 264 C348 202 368 172 398 172 C434 172 454 204 458 264 H344 Z"
              fill="#FBC02D"
            />
            {/* Neck & Face */}
            <rect x="378" y="158" width="18" height="20" rx="8" fill="#F2AE7E" />
            <rect x="368" y="120" width="38" height="46" rx="19" fill="#FDBA8C" />
            <circle cx="376" cy="140" r="2.2" fill="#231F42" />
            <circle cx="388" cy="140" r="2.2" fill="#231F42" />
            <path d="M377 152 Q382 157 387 152" stroke="#231F42" strokeWidth="2.2" fill="none" strokeLinecap="round" />

            {/* White Document Sheet */}
            <polygon points="346,224 394,224 406,270 358,270" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1" />

            {/* Left Expressive Gesture Hand */}
            <motion.g
              animate={{ rotate: [0, 5, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '346px 230px' }}
            >
              <path
                d="M346 232 L316 212 L304 198 C301 194 306 190 310 194 L324 206 L350 218 Z"
                fill="#FDBA8C"
              />
            </motion.g>
          </motion.g>

          {/* Ground Baseline */}
          <line x1="12" y1="294" x2="468" y2="294" stroke="#231F42" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
    </motion.div>
  );
}

/**
 * ============================================================================
 * SCENE 2: ISOMETRIC KANBAN BOARD & LIVE SYNC CARD (Uploaded Image 2)
 * True 30-degree isometric matrix(0.866, -0.5, 0.866, 0.5, 58, 192) keeps
 * To Do, In Progress, Done columns and cards aligned on the tablet surface.
 * ============================================================================
 */
function SceneIsometricKanban() {
  const isoMatrix = 'matrix(0.866, -0.5, 0.866, 0.5, 58, 192)';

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
          Task workflow
        </span>
        <h2 className="text-[21px] sm:text-[24px] font-bold text-[#1E293B] leading-snug dark:text-slate-100">
          Track work from <span className="text-[#5B54E8] dark:text-indigo-300">To Do</span> to{' '}
          <span className="text-[#5B54E8] dark:text-indigo-300">Done</span> in real time
        </h2>
      </motion.div>

      <div className="relative w-full max-w-[480px] h-[340px] flex items-center justify-center">
        <svg viewBox="0 0 500 340" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="boardEdge" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7C75F5" />
              <stop offset="100%" stopColor="#564EE6" />
            </linearGradient>
            <linearGradient id="purpleCard" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6C64F7" />
              <stop offset="100%" stopColor="#4F46E5" />
            </linearGradient>
            <filter id="kanbanShadow" x="-15%" y="-15%" width="130%" height="140%">
              <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#4F46E5" floodOpacity="0.16" />
            </filter>
            <filter id="floatCardShadow" x="-25%" y="-25%" width="150%" height="170%">
              <feDropShadow dx="0" dy="10" stdDeviation="7" floodColor="#4F46E5" floodOpacity="0.28" />
            </filter>
          </defs>

          {/* 1. Isometric Tablet Base & Columns in Exact Isometric Space */}
          <motion.g
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 120, damping: 16, delay: 0.12 }}
          >
            {/* Bottom Purple Rim (shifted +9px Y) */}
            <g transform="matrix(0.866, -0.5, 0.866, 0.5, 58, 201)" filter="url(#kanbanShadow)">
              <rect x="-16" y="-16" width="312" height="212" rx="18" fill="url(#boardEdge)" />
            </g>

            {/* Top White/Slate Board Surface */}
            <g transform={isoMatrix}>
              <rect
                x="-16"
                y="-16"
                width="312"
                height="212"
                rx="18"
                fill="#F8FAFC"
                stroke="#E2E8F0"
                strokeWidth="2"
              />

              {/* Column 1: To Do (u: 0..86) */}
              <motion.g
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.35, delay: 0.25 }}
              >
                <rect x="0" y="0" width="86" height="180" rx="10" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.4" />
                <text x="10" y="20" fill="#334155" fontSize="11.5" fontWeight="700">To Do</text>

                {/* Card 1 */}
                <g transform="translate(8, 30)">
                  <rect width="70" height="36" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                  <rect x="8" y="10" width="12" height="15" rx="2" stroke="#6366F1" strokeWidth="1.2" fill="none" />
                  <line x1="26" y1="14" x2="60" y2="14" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
                  <line x1="26" y1="22" x2="48" y2="22" stroke="#E2E8F0" strokeWidth="2.8" strokeLinecap="round" />
                </g>

                {/* Card 2 (Highlighted Purple Checked Card) */}
                <g transform="translate(8, 74)">
                  <rect width="70" height="36" rx="6" fill="url(#purpleCard)" />
                  <rect x="8" y="10" width="12" height="15" rx="2" stroke="#FFFFFF" strokeWidth="1.3" fill="none" />
                  <path d="M11 17.5 L13.5 20 L18 15" stroke="#FFFFFF" strokeWidth="1.4" fill="none" strokeLinecap="round" />
                  <line x1="26" y1="14" x2="60" y2="14" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="2.8" strokeLinecap="round" />
                  <line x1="26" y1="22" x2="48" y2="22" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2.8" strokeLinecap="round" />
                </g>

                {/* Card 3 */}
                <g transform="translate(8, 118)">
                  <rect width="70" height="36" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                  <circle cx="14" cy="18" r="6.5" stroke="#94A3B8" strokeWidth="1.2" fill="none" />
                  <path d="M14 14.5 V18 L16.5 19.5" stroke="#94A3B8" strokeWidth="1.2" fill="none" strokeLinecap="round" />
                  <line x1="26" y1="14" x2="58" y2="14" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
                  <line x1="26" y1="22" x2="44" y2="22" stroke="#E2E8F0" strokeWidth="2.8" strokeLinecap="round" />
                </g>
              </motion.g>

              {/* Column 2: In Progress (u: 97..183) */}
              <motion.g
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.35, delay: 0.38 }}
              >
                <rect x="97" y="0" width="86" height="180" rx="10" fill="#F1F5F9" stroke="#6366F1" strokeWidth="1.4" />
                <text x="107" y="20" fill="#334155" fontSize="11.5" fontWeight="700">In Progress</text>

                {/* Top Card */}
                <g transform="translate(105, 30)">
                  <rect width="70" height="36" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                  <rect x="8" y="10" width="12" height="15" rx="2" stroke="#6366F1" strokeWidth="1.2" fill="none" />
                  <line x1="26" y1="14" x2="60" y2="14" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
                  <line x1="26" y1="22" x2="46" y2="22" stroke="#E2E8F0" strokeWidth="2.8" strokeLinecap="round" />
                </g>

                {/* Target Slot Card */}
                <g transform="translate(105, 114)">
                  <rect width="70" height="36" rx="6" fill="#FFFFFF" stroke="#818CF8" strokeWidth="1.3" />
                  <rect x="8" y="10" width="12" height="15" rx="2" stroke="#6366F1" strokeWidth="1.2" fill="none" />
                  <line x1="26" y1="14" x2="58" y2="14" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
                  <line x1="26" y1="22" x2="44" y2="22" stroke="#E2E8F0" strokeWidth="2.8" strokeLinecap="round" />
                </g>
              </motion.g>

              {/* Column 3: Done (u: 194..280) */}
              <motion.g
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.35, delay: 0.5 }}
              >
                <rect x="194" y="0" width="86" height="180" rx="10" fill="#F1F5F9" stroke="#6366F1" strokeWidth="1.4" />
                <text x="204" y="20" fill="#334155" fontSize="11.5" fontWeight="700">Done</text>

                <g transform="translate(202, 30)">
                  <rect width="70" height="36" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                  <rect x="8" y="10" width="12" height="15" rx="2" stroke="#94A3B8" strokeWidth="1.2" fill="none" />
                  <line x1="26" y1="14" x2="60" y2="14" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
                  <line x1="26" y1="22" x2="46" y2="22" stroke="#E2E8F0" strokeWidth="2.8" strokeLinecap="round" />
                </g>

                <g transform="translate(202, 74)">
                  <rect width="70" height="36" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                  <line x1="12" y1="14" x2="58" y2="14" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
                  <line x1="12" y1="22" x2="44" y2="22" stroke="#E2E8F0" strokeWidth="2.8" strokeLinecap="round" />
                </g>
              </motion.g>
            </g>
          </motion.g>

          {/* 2. Levitating Purple Sync Card Hovering Above In Progress -> Done */}
          <motion.g
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: [0, -7, 0] }}
            transition={{
              opacity: { duration: 0.4, delay: 0.65 },
              y: { duration: 2.8, repeat: Infinity, ease: 'easeInOut' },
            }}
          >
            {/* Motion Trail Arcs Rising From In Progress Slot */}
            <path
              d="M254 180 C252 152 260 134 276 122"
              stroke="#6366F1"
              strokeOpacity="0.35"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M312 158 C314 134 320 120 330 110"
              stroke="#6366F1"
              strokeOpacity="0.3"
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />

            {/* Floating Isometric Purple Card */}
            <g transform="matrix(0.866, -0.5, 0.866, 0.5, 58, 134)" filter="url(#floatCardShadow)">
              <rect
                x="150"
                y="62"
                width="74"
                height="40"
                rx="8"
                fill="url(#purpleCard)"
                stroke="#FFFFFF"
                strokeWidth="1.4"
              />
              {/* Sync / Refresh Icon */}
              <g transform="translate(187, 82)">
                <path
                  d="M-7 0 A7 7 0 1 1 5 5.5"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  fill="none"
                />
                <polygon points="-10.5,-1 -3.5,-1 -7,4.5" fill="#FFFFFF" />
              </g>
            </g>
          </motion.g>
        </svg>
      </div>
    </motion.div>
  );
}

/**
 * ============================================================================
 * SCENE 3: 3D TEAM WORKSPACE & 5 HOLOGRAPHIC SCREENS (Uploaded Image 3)
 * Central collaboration desk, 3 teammates, floor data cables connecting
 * directly to the base of all 5 glowing blue holographic UI panels.
 * ============================================================================
 */
function SceneTeamHolograms() {
  const panels = [
    { x: 42, y: 86, w: 62, h: 108, skewY: -22, delay: 0.35, variant: 'doc' },
    { x: 118, y: 42, w: 68, h: 112, skewY: -16, delay: 0.45, variant: 'grid' },
    { x: 208, y: 18, w: 84, h: 104, skewY: 0, delay: 0.55, variant: 'list' },
    { x: 308, y: 38, w: 70, h: 112, skewY: 16, delay: 0.65, variant: 'radar' },
    { x: 394, y: 86, w: 62, h: 108, skewY: 22, delay: 0.75, variant: 'feed' },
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
          Team workspace
        </span>
        <h2 className="text-[21px] sm:text-[24px] font-bold text-[#1E293B] leading-snug dark:text-slate-100">
          Bring <span className="text-[#2563EB] dark:text-blue-300">your work tools</span>{' '}
          together in one workspace
        </h2>
      </motion.div>

      <div className="relative w-full max-w-[490px] h-[350px] flex items-center justify-center">
        <svg viewBox="0 0 500 350" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="holoBlue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B5BFD" />
              <stop offset="100%" stopColor="#6BA5FF" stopOpacity="0.92" />
            </linearGradient>
            <filter id="holoShadow" x="-15%" y="-15%" width="130%" height="140%">
              <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#2563EB" floodOpacity="0.2" />
            </filter>
          </defs>

          {/* 1. Data Connection Cables on Floor Plane Meeting Each Panel Base */}
          <motion.g
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.25 }}
            stroke="#4F7DF3"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          >
            <path d="M188 238 L73 190" />
            <path d="M206 220 L152 152" />
            <path d="M250 202 L250 130" />
            <path d="M294 220 L343 152" />
            <path d="M314 238 L425 190" />
          </motion.g>

          {/* Animated Data Pulses Traveling Outward */}
          <motion.circle
            r="3.5"
            fill="#2563EB"
            animate={{ cx: [188, 73], cy: [238, 190], opacity: [1, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
          />
          <motion.circle
            r="3.5"
            fill="#2563EB"
            animate={{ cx: [250, 250], cy: [202, 130], opacity: [1, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut', delay: 0.6 }}
          />
          <motion.circle
            r="3.5"
            fill="#2563EB"
            animate={{ cx: [314, 425], cy: [238, 190], opacity: [1, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut', delay: 1.1 }}
          />

          {/* 2. Five Floating Holographic Blue UI Panels */}
          {panels.map((p, idx) => (
            <motion.g
              key={idx}
              initial={{ opacity: 0, y: 20, scale: 0.82 }}
              animate={{ opacity: 1, y: [0, -5, 0], scale: 1 }}
              transition={{
                opacity: { duration: 0.4, delay: p.delay },
                scale: { type: 'spring', stiffness: 150, delay: p.delay },
                y: {
                  duration: 2.8 + idx * 0.25,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: p.delay + 0.3,
                },
              }}
              filter="url(#holoShadow)"
            >
              <g transform={`translate(${p.x}, ${p.y}) skewY(${p.skewY})`}>
                {/* Panel Base Pedestal Node */}
                <rect x={p.w / 2 - 6} y={p.h - 2} width="12" height="8" rx="3" fill="#2B44D8" />
                {/* 3D Depth Extrusion */}
                <rect x="4" y="3" width={p.w} height={p.h} rx="10" fill="#243BBF" />
                {/* Glassy Blue Front Panel */}
                <rect
                  width={p.w}
                  height={p.h}
                  rx="10"
                  fill="url(#holoBlue)"
                  stroke="#93C5FD"
                  strokeWidth="1.2"
                />
                {/* Header Bar */}
                <rect x="9" y="11" width={p.w * 0.42} height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.88" />
                <circle cx={p.w - 12} cy="13.5" r="3.5" fill="#FFFFFF" fillOpacity="0.65" />

                {p.variant === 'radar' ? (
                  <g>
                    <circle cx={p.w / 2} cy={p.h * 0.52} r="16" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.5" fill="none" />
                    <circle cx={p.w / 2} cy={p.h * 0.52} r="8" fill="#FFFFFF" fillOpacity="0.28" />
                    <line x1="10" y1={p.h - 18} x2={p.w - 10} y2={p.h - 18} stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2.5" strokeLinecap="round" />
                  </g>
                ) : p.variant === 'grid' ? (
                  <g>
                    <rect x="10" y="26" width={p.w / 2 - 13} height="28" rx="4" fill="#FFFFFF" fillOpacity="0.22" />
                    <rect x={p.w / 2 + 3} y="26" width={p.w / 2 - 13} height="28" rx="4" fill="#FFFFFF" fillOpacity="0.32" />
                    <rect x="10" y="62" width={p.w - 20} height="26" rx="4" fill="#FFFFFF" fillOpacity="0.18" />
                  </g>
                ) : (
                  <g>
                    <line x1="10" y1="28" x2={p.w - 12} y2="28" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.5" strokeLinecap="round" />
                    <line x1="10" y1="38" x2={p.w - 16} y2="38" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" />
                    <line x1="10" y1="48" x2={p.w - 12} y2="48" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" />
                    <line x1="10" y1="58" x2={p.w - 20} y2="58" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
                    <rect x="10" y={p.h - 24} width={p.w - 20} height="12" rx="4" fill="#FFFFFF" fillOpacity="0.26" />
                  </g>
                )}
              </g>
            </motion.g>
          ))}

          {/* 3. Central Isometric Collaboration Desk & 3 Team Members */}
          <motion.g
            initial={{ opacity: 0, scale: 0.88, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 130, delay: 0.2 }}
          >
            {/* Back Person (Purple Shirt + Chair) */}
            <g transform="translate(208, 152)">
              <rect x="6" y="14" width="32" height="36" rx="6" fill="#3B5BFD" />
              <path d="M12 36 C12 24 44 24 44 36 L48 56 H8 Z" fill="#A5B4FC" />
              <circle cx="28" cy="18" r="9.5" fill="#FDBA8C" />
              <path d="M18 18 C18 6 38 6 38 18 Z" fill="#1E1B4B" />
            </g>

            {/* Table Legs */}
            <line x1="252" y1="280" x2="252" y2="322" stroke="#3B82F6" strokeWidth="5" strokeLinecap="round" />
            <line x1="186" y1="246" x2="186" y2="286" stroke="#60A5FA" strokeWidth="4" strokeLinecap="round" />
            <line x1="318" y1="246" x2="318" y2="286" stroke="#60A5FA" strokeWidth="4" strokeLinecap="round" />

            {/* Isometric White Table */}
            <polygon points="170,236 252,192 336,236 252,280" fill="#FFFFFF" stroke="#DBEAFE" strokeWidth="2" />
            <polygon points="170,236 252,280 252,288 170,244" fill="#CBD5E1" />
            <polygon points="336,236 252,280 252,288 336,244" fill="#94A3B8" />

            {/* Cyan Hologram Pad & Monitor on Table */}
            <polygon points="222,222 252,206 282,222 252,238" fill="#67E8F9" fillOpacity="0.72" />
            <polygon points="262,210 296,192 296,220 262,238" fill="#3B82F6" stroke="#1D4ED8" strokeWidth="1.5" />

            {/* Left Foreground Person (Blue Shirt & Swivel Chair) */}
            <g transform="translate(154, 206)">
              {/* Legs */}
              <path d="M24 64 L44 76 L40 94 L32 92 L34 78 L18 70 Z" fill="#0F172A" />
              {/* Torso */}
              <path d="M18 34 C18 20 44 20 46 36 L44 68 H18 Z" fill="#3B82F6" />
              <circle cx="30" cy="16" r="9.5" fill="#FDBA8C" />
              <path d="M20 15 C20 4 40 4 40 16 Z" fill="#1E293B" />
              {/* Blue Office Chair Back & Base */}
              <rect x="4" y="34" width="22" height="32" rx="6" fill="#2563EB" />
              <line x1="15" y1="66" x2="15" y2="94" stroke="#1E3A8A" strokeWidth="4" />
              <line x1="3" y1="96" x2="27" y2="92" stroke="#1E3A8A" strokeWidth="3.5" strokeLinecap="round" />
            </g>

            {/* Right Foreground Person (Light Blue Shirt & Swivel Chair) */}
            <g transform="translate(284, 202)">
              {/* Legs */}
              <path d="M30 64 L10 76 L14 94 L22 92 L20 78 L36 70 Z" fill="#0F172A" />
              {/* Torso */}
              <path d="M12 34 C14 20 40 20 42 36 L40 68 H12 Z" fill="#BFDBFE" />
              <circle cx="26" cy="16" r="9.5" fill="#FDBA8C" />
              <path d="M16 15 C16 4 36 4 36 16 Z" fill="#1E293B" />
              {/* Blue Office Chair Back & Base */}
              <rect x="28" y="36" width="22" height="32" rx="6" fill="#2563EB" />
              <line x1="39" y1="68" x2="39" y2="96" stroke="#1E3A8A" strokeWidth="4" />
              <line x1="27" y1="98" x2="51" y2="94" stroke="#1E3A8A" strokeWidth="3.5" strokeLinecap="round" />
            </g>

            {/* Potted Plant (Left) & Blue Cylinders */}
            <ellipse cx="116" cy="264" rx="11" ry="4.5" fill="#93C5FD" />
            <rect x="105" y="264" width="22" height="18" rx="4" fill="#BFDBFE" />
            <path d="M116 262 L108 244 M116 262 L116 240 M116 262 L125 244" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />

            <ellipse cx="232" cy="316" rx="13" ry="5" fill="#60A5FA" />
            <rect x="219" y="316" width="26" height="18" rx="4" fill="#3B5BFD" />

            <ellipse cx="386" cy="256" rx="12" ry="4.5" fill="#60A5FA" />
            <rect x="374" y="256" width="24" height="16" rx="4" fill="#4F46E5" />
          </motion.g>
        </svg>
      </div>
    </motion.div>
  );
}

/**
 * ============================================================================
 * SCENE 4: CONNECTED DIGITAL ECOSYSTEM (Uploaded Image 4)
 * Central isometric tablet hub, properly localized skewY transforms on every
 * floating screen, glowing lightbulb, and workstation nodes around the circuit.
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
        <h2 className="text-[21px] sm:text-[24px] font-bold text-[#1E293B] leading-snug dark:text-slate-100">
          Keep your projects and team work{' '}
          <span className="text-[#1D4ED8] dark:text-blue-300">in sync automatically</span>
        </h2>
      </motion.div>

      <motion.div
        initial={{ scale: 0.93, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.45, delay: 0.15 }}
        className="relative w-full max-w-[460px] h-[340px] rounded-[28px] bg-gradient-to-br from-[#2459B8] via-[#2B6CB0] to-[#3B82F6] shadow-[0_24px_48px_rgba(37,99,235,0.24)] overflow-hidden p-3"
      >
        <svg viewBox="0 0 460 340" className="w-full h-full">
          {/* 1. Isometric White Circuit Grid Lines */}
          <motion.g
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            stroke="#FFFFFF"
            strokeOpacity="0.65"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          >
            <path d="M98 148 L175 188 M132 124 L208 164 M84 218 L160 178" />
            <path d="M292 154 L364 116 M312 188 L384 226 M266 232 L328 266" />
            <path d="M148 248 L212 214 M176 272 L238 238" />
          </motion.g>

          {/* 2. Central Giant Isometric Tablet Hub */}
          <motion.g
            initial={{ scale: 0.78, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 140, delay: 0.2 }}
          >
            <polygon points="130,192 228,138 334,195 236,250" fill="#1E3A8A" />
            <polygon points="130,185 228,131 334,188 236,243" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="2" />
            <polygon points="148,185 228,141 316,188 236,232" fill="#F8FAFC" />
            {/* App Tiles Inside Tablet */}
            <polygon points="182,182 210,167 230,178 202,193" fill="#3B82F6" />
            <polygon points="216,164 242,150 262,161 236,175" fill="#60A5FA" />
            <polygon points="210,198 238,183 258,194 230,209" fill="#2563EB" />
            <polygon points="244,180 270,166 290,177 264,191" fill="#93C5FD" />
          </motion.g>

          {/* 3. Standing Person Node on Central Tablet */}
          <motion.g
            initial={{ y: -14, opacity: 0 }}
            animate={{ y: [0, -3, 0], opacity: 1 }}
            transition={{
              opacity: { delay: 0.45 },
              y: { duration: 2.5, repeat: Infinity, ease: 'easeInOut' },
            }}
            transform="translate(268, 126)"
          >
            <rect x="6" y="34" width="12" height="28" rx="3" fill="#0F172A" />
            <rect x="4" y="16" width="16" height="20" rx="5" fill="#60A5FA" />
            <circle cx="12" cy="9" r="6" fill="#FDBA8C" />
            <path d="M6 8 C6 2 18 2 18 8 Z" fill="#0F172A" />
          </motion.g>

          {/* 4. Floating Left Smartphone & Social Feed Window */}
          <motion.g
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: [0, -5, 0] }}
            transition={{
              opacity: { delay: 0.35 },
              y: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
            }}
          >
            <g transform="translate(24, 34) skewY(-22)">
              <rect width="48" height="82" rx="8" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="2" />
              <rect x="6" y="12" width="36" height="14" rx="3" fill="#3B82F6" />
              <rect x="6" y="32" width="36" height="14" rx="3" fill="#93C5FD" />
              <rect x="6" y="52" width="36" height="14" rx="3" fill="#DBEAFE" />
            </g>

            <g transform="translate(122, 18) skewY(-20)">
              <rect width="68" height="88" rx="8" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="1.5" />
              <circle cx="16" cy="24" r="8" fill="#3B82F6" />
              <rect x="30" y="18" width="30" height="10" rx="3" fill="#CBD5E1" />
              <circle cx="16" cy="48" r="8" fill="#60A5FA" />
              <rect x="30" y="42" width="30" height="10" rx="3" fill="#CBD5E1" />
            </g>
          </motion.g>

          {/* 5. Glowing Idea Lightbulb (Top Center-Right) */}
          <motion.g
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [1, 1.1, 1], opacity: 1 }}
            transition={{
              opacity: { delay: 0.55 },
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
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', delay: 0.5 }}
            transform="translate(330, 18) skewY(22)"
          >
            <rect width="106" height="72" rx="8" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="2.2" />
            <rect x="8" y="11" width="90" height="50" rx="4" fill="#EFF6FF" />
            <rect x="16" y="18" width="24" height="18" rx="3" fill="#3B82F6" />
            <rect x="46" y="22" width="22" height="14" rx="3" fill="#60A5FA" />
            <rect x="74" y="26" width="18" height="18" rx="3" fill="#2563EB" />
          </motion.g>

          {/* 7. Bottom Left, Center & Right Workstation Nodes (Properly Localized Transforms) */}
          <motion.g
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
          >
            {/* Bottom Left Desk & Student */}
            <polygon points="18,268 88,232 158,270 88,308" fill="#1E3A8A" />
            <polygon points="18,268 88,308 88,334 18,294" fill="#172554" />
            <g transform="translate(86, 224) skewY(22)">
              <rect width="38" height="28" rx="3" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="1.5" />
            </g>
            <circle cx="48" cy="258" r="7" fill="#FDBA8C" />
            <rect x="38" y="266" width="20" height="26" rx="5" fill="#0F172A" />

            {/* Bottom Center-Right Monitor & Student */}
            <g transform="translate(242, 260) skewY(-20)">
              <rect width="54" height="36" rx="4" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="2" />
              <rect x="6" y="6" width="42" height="22" rx="2" fill="#DBEAFE" />
            </g>
            <circle cx="322" cy="264" r="7" fill="#FDBA8C" />
            <rect x="313" y="272" width="18" height="34" rx="4" fill="#0F172A" />

            {/* Right Woman Working on Screen */}
            <g transform="translate(360, 186) skewY(22)">
              <rect width="74" height="48" rx="5" fill="#F8FAFC" stroke="#1E3A8A" strokeWidth="2" />
              <rect x="6" y="6" width="62" height="34" rx="3" fill="#EFF6FF" />
            </g>
            <circle cx="400" cy="224" r="7" fill="#FDBA8C" />
            <path d="M390 232 H410 L414 260 H386 Z" fill="#0F172A" />
          </motion.g>
        </svg>
      </motion.div>
    </motion.div>
  );
}

/**
 * ============================================================================
 * SahaCollab brand logo component
 * ============================================================================
 */
function SahaCollabLogo() {
  return (
    <>
      <img src="/logo.png" alt="SahaCollab" className="h-12 w-auto max-w-[240px] object-contain dark:hidden" />
      <img src="/light_logo.png" alt="" aria-hidden="true" className="hidden h-12 w-auto max-w-[240px] object-contain dark:block" />
    </>
  );
}

function LoginNetworkPattern() {
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-[0.14] dark:opacity-[0.22]" aria-hidden="true">
      <svg className="h-full w-full" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="login-poly-base" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#164b93" />
            <stop offset="0.52" stopColor="#1683c6" />
            <stop offset="1" stopColor="#36b9df" />
          </linearGradient>
          <linearGradient id="login-poly-light" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#4ebfe9" />
            <stop offset="1" stopColor="#9be6f6" />
          </linearGradient>
          <linearGradient id="login-poly-dark" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#092e66" />
            <stop offset="1" stopColor="#1768ad" />
          </linearGradient>
        </defs>
        <path fill="url(#login-poly-base)" d="M0 0h800v1000H0z" />
        <g stroke="#b6eeff" strokeOpacity=".16" strokeWidth="2">
          <path fill="url(#login-poly-dark)" d="M0 0h210L75 180z" />
          <path fill="#1d5da6" d="m210 0 185 0-120 175L75 180z" />
          <path fill="url(#login-poly-light)" d="M395 0h405v185L570 145 445 220 275 175z" />
          <path fill="#2378bb" d="m0 0 75 180L0 310z" />
          <path fill="#2f9bd0" d="m75 180 200-5 85 175-210 35z" />
          <path fill="url(#login-poly-dark)" d="m275 175 170 45 125-75-30 220-185-15z" />
          <path fill="#54c7e7" d="m570 145 230 40v180l-200 0-100-80z" />
          <path fill="#14528f" d="M0 310 150 385 0 530z" />
          <path fill="url(#login-poly-light)" d="m150 385 210-35 120 170-210 25z" />
          <path fill="#1c69ad" d="m360 350 180 15 100 190-160-35z" />
          <path fill="#75d7ee" d="m600 365 200 0v235l-160-45-100-50z" />
          <path fill="url(#login-poly-dark)" d="M0 530 150 385l120 160-70 200L0 690z" />
          <path fill="#2b86c3" d="m270 545 210-25 60 215-215 30z" />
          <path fill="url(#login-poly-light)" d="m480 520 160 45 160 35v180l-270-45z" />
          <path fill="#145394" d="M0 690 200 745 120 1000H0z" />
          <path fill="#2379b7" d="m200 745 125 20 120 120-40 115H120z" />
          <path fill="url(#login-poly-light)" d="m325 765 215-30 180 45 80 220H445z" />
          <path fill="#1b64a5" d="m540 735 270 45-90-180-100-35z" />
        </g>
      </svg>
    </div>
  )
}

const SCENES = [
  { id: 0, label: 'Team discussions', component: SceneVectorCollaboration },
  { id: 1, label: 'Task workflow', component: SceneIsometricKanban },
  { id: 2, label: 'Team workspace', component: SceneTeamHolograms },
  { id: 3, label: 'Connected projects', component: SceneDigitalEcosystem },
];

export default function ProvidedLogin({ register = false, reset = false }) {
  const { user, loading: authLoading, login, register: signup } = useAuth();
  const { theme, toggle: toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const resetToken = searchParams.get('token') || '';
  const from = location.state?.from || '/app';
  // Login Form States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(register);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showResetPasswordConfirm, setShowResetPasswordConfirm] = useState(false);
  const [resetComplete, setResetComplete] = useState(false);

  // GIF-Style Continuous Illustration Loop States
  const [activeScene, setActiveScene] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [replayKey, setReplayKey] = useState(0);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    try {
      if (sessionStorage.getItem('sahacollab:session-expired-notice') === '1') {
        sessionStorage.removeItem('sahacollab:session-expired-notice');
        showToast('Your session has expired. Please log in again.');
      }
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return showToast('Enter your email address.');
    setBusy(true);
    try {
      await api.post('/auth/forgot-password/', { email: email.trim() });
      setResetEmail(email.trim());
      setResetSent(true);
    } catch (err) {
      showToast(errorMessage(err, 'Unable to request a reset email. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (!resetToken) return showToast('This reset link is incomplete. Request a new reset email.');
    if (resetPassword.length < 10) return showToast('Use at least 10 characters for your password.');
    if (resetPassword !== resetPasswordConfirm) return showToast('Passwords do not match.');
    setBusy(true);
    try {
      await api.post('/auth/reset-password/', {
        token: resetToken,
        new_password: resetPassword,
        confirm_password: resetPasswordConfirm,
      });
      setResetComplete(true);
    } catch (err) {
      showToast(errorMessage(err, 'This reset link is invalid or expired.'));
    } finally {
      setBusy(false);
    }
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

  if (!reset && !authLoading && user) return <Navigate to={user.is_superuser ? '/super-admin/dashboard' : from} replace />;

  const CurrentSceneComponent = SCENES[activeScene].component;

  return (
    <div className="min-h-screen w-full bg-white text-[#1E293B] grid grid-cols-1 lg:grid-cols-12 font-sans antialiased overflow-x-hidden dark:bg-slate-950 dark:text-slate-100">
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-[#1E293B] text-white text-xs sm:text-sm font-medium px-5 py-2.5 rounded-full shadow-xl dark:bg-slate-100 dark:text-slate-900"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          LEFT COLUMN: myEdlinks AUTHENTICATION FORM
      ==================================================================== */}
      <section className="lg:col-span-6 relative isolate bg-gradient-to-br from-white via-[#f7fbfe] to-[#eaf5fa] flex flex-col justify-center items-center px-6 sm:px-12 md:px-16 py-10 min-h-screen dark:from-slate-950 dark:via-[#0d1b2a] dark:to-[#102c3c]">
        <LoginNetworkPattern />
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          className="absolute right-5 top-5 z-30 inline-flex size-10 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#334155] shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? <Sun className="size-[18px]" aria-hidden="true" /> : <Moon className="size-[18px]" aria-hidden="true" />}
        </button>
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
          className="relative z-10 w-full max-w-[390px]"
        >
          {/* Brand Logo */}
          <div className="flex justify-center mb-5">
            <SahaCollabLogo />
          </div>

          {/* Heading & Subheading */}
          <div className="text-center mb-7">
              <h1 className="text-[24px] sm:text-[26px] font-bold text-[#1E293B] tracking-[-0.015em] dark:text-slate-50">
              {reset ? (resetComplete ? 'Password updated' : 'Choose a new password') : isForgotMode ? (resetSent ? 'Check your inbox' : 'Forgot your password?') : isRegisterMode ? 'Create your SahaCollab account' : 'Welcome back'}
            </h1>
            <p className="text-[13px] text-[#64748B] mt-1.5 dark:text-slate-400">
              {reset ? (
                resetComplete ? 'Your password has been changed. You can now sign in with your new credentials.' : 'Set a new password to secure your SahaCollab account.'
              ) : isForgotMode ? (
                resetSent ? (
                  <>If an account exists for <span className="font-semibold text-[#1E293B] dark:text-slate-100">{resetEmail}</span>, reset instructions are on the way.</>
                ) : (
                  <>Enter your account email and we&apos;ll send you a secure reset link.</>
                )
              ) : (
                <>
                  {isRegisterMode ? 'Already have an account? ' : 'New to SahaCollab? '}
                  <button
                    type="button"
                    onClick={() => { setIsRegisterMode((value) => !value); setIsForgotMode(false); setResetSent(false); }}
                    className="text-[#1A73E8] font-medium underline underline-offset-2 hover:text-[#1557B0] cursor-pointer dark:text-sky-400 dark:hover:text-sky-300"
                  >
                    {isRegisterMode ? 'Sign in' : 'Create an account'}
                  </button>
                </>
              )}
            </p>
          </div>

          {/* Login / Register / Forgot Form */}
          {reset ? (
            resetComplete ? (
              <div className="space-y-4 text-center">
                <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 size={28} aria-hidden="true" />
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/login', { replace: true })}
                  className="w-full h-[46px] rounded-[8px] bg-[#1976D2] hover:bg-[#1565C0] text-white text-[14px] font-semibold shadow-[0_6px_16px_rgba(25,118,210,0.25)] transition-colors cursor-pointer"
                >
                  Continue to sign in <ArrowRight className="ml-1 inline-block size-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                {!resetToken ? <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] leading-5 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">This link is missing its reset token. Request a new reset email to continue.</p> : null}
                <div className="relative">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={10}
                    placeholder="New password (at least 10 characters)"
                    aria-label="New password"
                    className="w-full h-[46px] pl-4 pr-11 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500"
                  />
                  <button type="button" onClick={() => setShowResetPassword((value) => !value)} className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#1E293B] dark:text-slate-400 dark:hover:text-slate-100" aria-label={showResetPassword ? 'Hide new password' : 'Show new password'}>
                    {showResetPassword ? <Eye className="size-[18px]" /> : <EyeOff className="size-[18px]" />}
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showResetPasswordConfirm ? 'text' : 'password'}
                    value={resetPasswordConfirm}
                    onChange={(e) => setResetPasswordConfirm(e.target.value)}
                    autoComplete="new-password"
                    minLength={10}
                    placeholder="Confirm new password"
                    aria-label="Confirm new password"
                    className="w-full h-[46px] pl-4 pr-11 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500"
                  />
                  <button type="button" onClick={() => setShowResetPasswordConfirm((value) => !value)} className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#1E293B] dark:text-slate-400 dark:hover:text-slate-100" aria-label={showResetPasswordConfirm ? 'Hide confirm password' : 'Show confirm password'}>
                    {showResetPasswordConfirm ? <Eye className="size-[18px]" /> : <EyeOff className="size-[18px]" />}
                  </button>
                </div>
                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  type="submit"
                  disabled={busy || !resetToken}
                  className="w-full h-[46px] rounded-[8px] bg-[#1976D2] hover:bg-[#1565C0] disabled:opacity-60 text-white text-[14px] font-semibold shadow-[0_6px_16px_rgba(25,118,210,0.25)] transition-colors cursor-pointer"
                >
                  {busy ? 'Updating password…' : 'Reset password'}
                </motion.button>
                <Link to="/login" className="block w-full text-center text-[13px] font-medium text-[#64748B] transition hover:text-[#1E293B] dark:text-slate-400 dark:hover:text-slate-100">Back to sign in</Link>
              </form>
            )
          ) : isForgotMode ? (
            resetSent ? (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => { setIsForgotMode(false); setResetSent(false); setIsRegisterMode(false); }}
                  className="w-full h-[46px] rounded-[8px] bg-[#1976D2] hover:bg-[#1565C0] text-white text-[14px] font-semibold shadow-[0_6px_16px_rgba(25,118,210,0.25)] transition-colors cursor-pointer"
                >
                  Back to sign in
                </button>
                <button
                  type="button"
                  onClick={() => { setResetSent(false); }}
                  className="w-full text-[13px] font-medium text-[#64748B] transition hover:text-[#1E293B] dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                >
                  Use a different email
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="you@example.com"
                    aria-label="Email address"
                    className="w-full h-[46px] px-4 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500"
                  />
                </div>
                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  type="submit"
                  disabled={busy}
                  className="w-full h-[46px] rounded-[8px] bg-[#1976D2] hover:bg-[#1565C0] disabled:opacity-60 text-white text-[14px] font-semibold shadow-[0_6px_16px_rgba(25,118,210,0.25)] transition-colors cursor-pointer"
                >
                  {busy ? 'Sending link…' : 'Send reset link'}
                </motion.button>
                <button
                  type="button"
                  onClick={() => { setIsForgotMode(false); setResetSent(false); }}
                  className="w-full text-[13px] font-medium text-[#64748B] transition hover:text-[#1E293B] dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                >
                  Back to sign in
                </button>
              </form>
            )
          ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {isRegisterMode ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" placeholder="First name" aria-label="First name" className="w-full h-[46px] px-4 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500" />
                  <input required value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" placeholder="Last name" aria-label="Last name" className="w-full h-[46px] px-4 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500" />
                </div>
                <input required value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} autoComplete="organization" placeholder="Organization name" aria-label="Organization name" className="w-full h-[46px] px-4 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500" />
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
                className="w-full h-[46px] px-4 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500"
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
                className="w-full h-[46px] pl-4 pr-11 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E293B] p-1 cursor-pointer dark:text-slate-400 dark:hover:text-slate-100"
                aria-label="Toggle password visibility"
              >
                {showPassword ? (
                  <Eye className="w-[18px] h-[18px]" />
                ) : (
                  <EyeOff className="w-[18px] h-[18px]" />
                )}
              </button>
            </div>

            {isRegisterMode ? (
              <>
                <input required type={showPassword ? 'text' : 'password'} value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} autoComplete="new-password" minLength={10} placeholder="Confirm password" aria-label="Confirm password" className="w-full h-[46px] px-4 rounded-[8px] bg-white border border-[#CBD5E1] text-[13.5px] text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15 transition-all dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100 dark:placeholder-slate-500" />
                <label className="flex items-start gap-2.5 pt-1 text-[12px] leading-5 text-[#64748B] dark:text-slate-400"><input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#1976D2]" /><span>I agree to the <Link to="/terms" className="font-medium text-[#1A73E8] underline underline-offset-2 hover:text-[#1557B0] dark:text-sky-400 dark:hover:text-sky-300">Terms &amp; Conditions</Link> and <Link to="/privacy" className="font-medium text-[#1A73E8] underline underline-offset-2 hover:text-[#1557B0] dark:text-sky-400 dark:hover:text-sky-300">Privacy Policy</Link>.</span></label>
              </>
            ) : null}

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

            {/* Forgot Password Link */}
            {!isRegisterMode && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => { setIsForgotMode(true); setResetSent(false); }}
                  className="text-[12.5px] font-medium text-[#1A73E8] underline underline-offset-2 hover:text-[#1557B0] cursor-pointer dark:text-sky-400 dark:hover:text-sky-300"
                >
                  Forgot password?
                </button>
              </div>
            )}
          </form>
          )}
        </motion.div>
      </section>

      {/* ====================================================================
          RIGHT COLUMN: GIF-STYLE CONTINUOUS ANIMATED ILLUSTRATIONS STAGE
          Displays all 5 uploaded illustrations with staggered component
          entrances, smooth looping motion, and interactive scene controls.
      ==================================================================== */}
      <section className="hidden lg:col-span-6 lg:relative lg:flex lg:flex-col lg:justify-between lg:min-h-screen lg:overflow-hidden lg:border-l lg:border-[#E2E8F0] lg:bg-gradient-to-b lg:from-[#F4F8FD] lg:via-[#EBF2FB] lg:to-[#E2ECFA] dark:lg:from-slate-900 dark:lg:via-slate-900 dark:lg:to-slate-950 dark:lg:border-slate-800">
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

        {/* Center Animated Stage */}
        <div className="relative flex-1 flex items-center justify-center z-20 py-6">
          <AnimatePresence mode="wait">
            <CurrentSceneComponent key={`${activeScene}-${replayKey}`} />
          </AnimatePresence>
        </div>

        {/* Scene Indicator Pills */}
        <div className="relative z-20 flex items-center justify-center gap-2 pb-6 px-4">
          {SCENES.map((scene, idx) => (
            <button
              key={scene.id}
              type="button"
              onClick={() => {
                setActiveScene(idx);
                setReplayKey((k) => k + 1);
              }}
              aria-label={`View ${scene.label}`}
              title={scene.label}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                activeScene === idx
                  ? 'w-7 bg-[#2563EB]'
                  : 'w-2 bg-[#94A3B8]/50 hover:bg-[#64748B]/70'
              }`}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
