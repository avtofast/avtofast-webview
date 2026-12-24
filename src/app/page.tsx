'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { DeviceWrapper } from '@/components/common/DeviceWrapper';
import { Header } from '@/components/common/Header';
import { BottomNavigation } from '@/components/common/BottomNavigation';
import { Toast } from '@/components/common/Toast';
import { HomeScreen } from '@/components/screens/HomeScreen';
import { TopicsScreen } from '@/components/screens/TopicsScreen';
import { AIComingSoonScreen } from '@/components/screens/AIComingSoonScreen';
import { MockExamScreen } from '@/components/screens/MockExamScreen';
import { ProfileScreen } from '@/components/screens/ProfileScreen';
import { PracticeScreen } from '@/components/screens/PracticeScreen';
import { SignDrillScreen } from '@/components/screens/SignDrillScreen';
import { DiagnosticScreen } from '@/components/screens/DiagnosticScreen';
import { PremiumSheet } from '@/components/premium/PremiumSheet';
import { OnboardingScreen } from '@/components/onboarding/OnboardingScreen';

export default function Page() {
  const { activeTab, practiceRequest, signDrill, diagnosticOpen, needsLogin } = useApp();

  // A browser visitor without a session goes through onboarding first:
  // language, goal, then Telegram sign-in (or a look around as a guest).
  if (needsLogin) {
    return (
      <DeviceWrapper>
        <OnboardingScreen />
      </DeviceWrapper>
    );
  }

  return (
    <DeviceWrapper>
      <Toast />

      <Header />

      <main className="flex-1 w-full">
        {activeTab === 'home' && <HomeScreen />}
        {activeTab === 'topics' && <TopicsScreen />}
        {activeTab === 'ai' && <AIComingSoonScreen />}
        {activeTab === 'exam' && <MockExamScreen />}
        {activeTab === 'profile' && <ProfileScreen />}
      </main>

      {/* Practice runs full-screen over whichever tab started it, so closing
          it returns the learner exactly where they were. */}
      {practiceRequest && <PracticeScreen />}

      {signDrill && !practiceRequest && <SignDrillScreen />}

      {diagnosticOpen && !practiceRequest && <DiagnosticScreen />}

      {!practiceRequest && !signDrill && !diagnosticOpen && <BottomNavigation />}

      <PremiumSheet />
    </DeviceWrapper>
  );
}
