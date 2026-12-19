// Every page of the app: its address, its screen and who may open it.
//
// To add a page, write a screen in screens/, import it here and add a line to the list.

import { session, isTeacher } from './session.js';
import { loginScreen, registerScreen, guestScreen } from './screens/entry.js';
import { standingsScreen } from './screens/standings.js';
import { profileScreen } from './screens/student/profile.js';
import { homeScreen } from './screens/student/home.js';
import { quizScreen } from './screens/student/quiz.js';
import { dashboardScreen } from './screens/teacher/dashboard.js';
import { newQuizScreen, quizSettingsScreen } from './screens/teacher/quiz-settings.js';
import { questionsScreen } from './screens/teacher/questions.js';
import { participantsScreen } from './screens/teacher/participants.js';
import { studentsScreen } from './screens/teacher/students.js';

const nobody = () => !session.user;
const newStudent = () => session.user && !isTeacher() && !session.profile.roll;
const student = () => session.user && !isTeacher() && Boolean(session.profile.roll);
const teacher = () => isTeacher();

export const routes = [
  { path: '/login', screen: loginScreen, openTo: nobody },
  { path: '/register', screen: registerScreen, openTo: nobody },
  { path: '/guest', screen: guestScreen, openTo: nobody },

  { path: '/profile', screen: profileScreen, openTo: newStudent },
  { path: '/', screen: homeScreen, openTo: student },
  { path: '/quiz/:quizId', screen: quizScreen, openTo: student },
  { path: '/quiz/:quizId/standings', screen: standingsScreen, openTo: student },

  { path: '/teacher', screen: dashboardScreen, openTo: teacher },
  { path: '/teacher/students', screen: studentsScreen, openTo: teacher },
  { path: '/teacher/new-quiz', screen: newQuizScreen, openTo: teacher },
  { path: '/teacher/quiz/:quizId/questions', screen: questionsScreen, openTo: teacher },
  { path: '/teacher/quiz/:quizId/participants', screen: participantsScreen, openTo: teacher },
  { path: '/teacher/quiz/:quizId/standings', screen: standingsScreen, openTo: teacher },
  { path: '/teacher/quiz/:quizId/settings', screen: quizSettingsScreen, openTo: teacher },
];

export const canOpen = route => route.openTo();

// Where each kind of user starts.
export function homePath() {
  if (nobody()) return '/login';
  if (isTeacher()) return '/teacher';
  return session.profile.roll ? '/' : '/profile';
}
