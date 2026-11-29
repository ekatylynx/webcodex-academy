// import { Logo } from '@/shared/ui/logo';
// import { NavLinks } from '@/features/navigation';
// import { UserMenu } from '@/shared/auth/components/UserMenu';
// import { useCurrentUser } from '@/entities/user';

import { ThemeSelect } from "@/shared/lib/theme/ThemeSelect";
import { Link } from "react-router";
import './Header.css'
import { UserDropMenu } from './UserDropMenu';
import { SearchForm } from "@/shared/ui/search";
import { BeginnerGuideNavLink } from "@/features/grade-access";

export function Header() {
  // const user = useCurrentUser();

  return (
    <header className="app-header">
      <div className="app-header-wrapper">
        <Link className="brand" to="/learn">
          Web Dev
        </Link>

        {/* <Logo />
      <NavLinks /> */}
        <div className="header-wrapper">
          <nav className="header-nav" aria-label="Основная навигация">
            <BeginnerGuideNavLink />
            <Link to="/learn" className='nav-link'>Обучение</Link>
            <Link to="/quizzes" className='nav-link'>Тесты</Link>
            <Link to="/my/quiz-attempts" className='nav-link'>Мои попытки</Link>
            <Link to="/favorites" className='nav-link'>Избранное</Link>
            <Link to="/roadmap" className='nav-link'>Roadmap</Link>
          </nav>
          
          <div className="header-search-container">
            <SearchForm />
          </div>

          <ThemeSelect />

          <div className="userMenu-wrapper">
            {/* <span className="signin-font"> */}
            <UserDropMenu />
            {/* </span> */}
          </div>

          {/* {user ? <UserMenu user={user} /> : <LoginButton />} */}
        </div>
      </div>

    </header>
  );
}
