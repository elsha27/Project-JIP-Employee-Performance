import { useState } from "react";

function DashboardSPVMetis() {
  const [query, setQuery] = useState("");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [itemType, setItemType] = useState("task");

  const handleSearch = (event) => {
    setQuery(event.target.value);
  };

  const handleToggle = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {/* Loading Screen */}
      <div id="loading-screen" className="loading-screen">
        <div className="loading-spinner">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      </div>

      {/* Admin App Container */}
      <div className="admin-app">
        {/* Main Wrapper */}
        <div className="admin-wrapper" id="admin-wrapper">
          {/* Header */}
          <header className="admin-header">
            <nav className="navbar navbar-expand-lg navbar-light bg-white border-bottom">
              <div className="container-fluid">
                {/* Logo/Brand - Now first on the left */}
                <a
                  className="navbar-brand d-flex align-items-center"
                  href="./index.html"
                >
                  <img
                    src="/metis/assets/images/logo.svg"
                    alt="Logo"
                    height="32"
                    className="d-inline-block align-text-top me-2"
                  />
                  <span className="h4 mb-0 fw-bold text-primary-emphasis">
                    Metis
                  </span>
                </a>

                {/* Sidebar Toggle */}
                <button
                  className="hamburger-menu"
                  type="button"
                  onClick={handleToggle}
                  aria-label="Toggle sidebar"
                  aria-expanded={isSidebarOpen}
                >
                  <i className="bi bi-list"></i>
                </button>

                {/* Search Bar with Alpine.js */}
                <div
                  className="search-container flex-grow-1 mx-4"
                  data="searchComponent"
                >
                  <div className="position-relative">
                    <input
                      type="search"
                      className="form-control"
                      placeholder="Search... (Ctrl+K)"
                      value={query}
                      onChange={handleSearch}
                      data-search-input
                      aria-label="Search"
                    />
                    <i className="bi bi-search position-absolute top-50 end-0 translate-middle-y me-3"></i>

                    {/* Search Results Dropdown */}
                    <div
                      show="results.length > 0"
                      transition:enter="transition ease-out duration-100"
                      transition:enter-start="opacity-0 scale-95"
                      transition:enter-end="opacity-100 scale-100"
                      className="position-absolute top-100 start-0 w-100 bg-white border rounded-2 shadow-lg mt-1 z-3"
                    >
                      <template
                        htmlFor="result in results"
                        bind:key="result.title"
                      >
                        <a
                          bind:href="result.url"
                          className="d-block px-3 py-2 text-decoration-none text-dark border-bottom"
                        >
                          <div className="d-flex align-items-center">
                            <i className="bi bi-file-text me-2 text-muted"></i>
                            <span text="result.title"></span>
                            <small
                              className="ms-auto text-muted"
                              text="result.type"
                            ></small>
                          </div>
                        </a>
                      </template>
                    </div>
                  </div>
                </div>

                {/* Right Side Icons */}
                <div className="navbar-nav flex-row">
                  {/* Theme Toggle with Alpine.js */}
                  <div data="themeSwitch">
                    <button
                      className="btn btn-outline-secondary me-2"
                      type="button"
                      onClick={handleToggle}
                      data-bs-toggle="tooltip"
                      data-bs-placement="bottom"
                      title="Toggle theme"
                    >
                      <i
                        className="bi bi-sun-fill"
                        show="currentTheme === 'light'"
                      ></i>
                      <i
                        className="bi bi-moon-fill"
                        show="currentTheme === 'dark'"
                      ></i>
                    </button>
                  </div>

                  {/* Fullscreen Toggle (hidden on phones) */}
                  <button
                    className="btn btn-outline-secondary me-2 d-none d-lg-inline-block"
                    type="button"
                    data-fullscreen-toggle
                    data-bs-toggle="tooltip"
                    data-bs-placement="bottom"
                    title="Toggle fullscreen"
                  >
                    <i className="bi bi-arrows-fullscreen icon-hover"></i>
                  </button>

                  {/* Notifications */}
                  <div className="dropdown me-2">
                    <button
                      className="btn btn-outline-secondary position-relative"
                      type="button"
                      data-bs-toggle="dropdown"
                      aria-expanded="false"
                    >
                      <i className="bi bi-bell"></i>
                      <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                        3
                      </span>
                    </button>
                    <ul className="dropdown-menu dropdown-menu-end">
                      <li>
                        <h6 className="dropdown-header">Notifications</h6>
                      </li>
                      <li>
                        <a className="dropdown-item" href="#">
                          New user registered
                        </a>
                      </li>
                      <li>
                        <a className="dropdown-item" href="#">
                          Server status update
                        </a>
                      </li>
                      <li>
                        <a className="dropdown-item" href="#">
                          New message received
                        </a>
                      </li>
                      <li>
                        <hr className="dropdown-divider" />
                      </li>
                      <li>
                        <a className="dropdown-item text-center" href="#">
                          View all notifications
                        </a>
                      </li>
                    </ul>
                  </div>

                  {/* User Menu */}
                  <div className="dropdown">
                    <button
                      className="btn btn-outline-secondary d-flex align-items-center"
                      type="button"
                      data-bs-toggle="dropdown"
                      aria-expanded="false"
                    >
                      <img
                        src="/metis/assets/images/avatar-placeholder.svg"
                        alt="User Avatar"
                        width="24"
                        height="24"
                        className="rounded-circle me-2"
                      />
                      <span className="d-none d-md-inline">John Doe</span>
                      <i className="bi bi-chevron-down ms-1"></i>
                    </button>
                    <ul className="dropdown-menu dropdown-menu-end">
                      <li>
                        <a className="dropdown-item" href="#">
                          <i className="bi bi-person me-2"></i>Profile
                        </a>
                      </li>
                      <li>
                        <a className="dropdown-item" href="#">
                          <i className="bi bi-gear me-2"></i>Settings
                        </a>
                      </li>
                      <li>
                        <hr className="dropdown-divider" />
                      </li>
                      <li>
                        <a className="dropdown-item" href="#">
                          <i className="bi bi-box-arrow-right me-2"></i>Logout
                        </a>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </nav>
          </header>

          {/* Sidebar */}
          <aside
            className={`admin-sidebar ${isSidebarOpen ? "" : "sidebar-hidden"}`}
            id="admin-sidebar"
          >
            <div className="sidebar-content">
              <nav className="sidebar-nav">
                <ul className="nav flex-column">
                  <li className="nav-item">
                    <a className="nav-link active" href="./index.html">
                      <i className="bi bi-speedometer2"></i>
                      <span>Dashboard</span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="#!" rel="noopener">
                      <i className="bi bi-rocket-takeoff"></i>
                      <span>Go Pro</span>
                      <span className="badge bg-danger rounded-pill ms-auto">
                        Hot
                      </span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./analytics.html">
                      <i className="bi bi-graph-up"></i>
                      <span>Analytics</span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./users.html">
                      <i className="bi bi-people"></i>
                      <span>Users</span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./products.html">
                      <i className="bi bi-box"></i>
                      <span>Products</span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./orders.html">
                      <i className="bi bi-bag-check"></i>
                      <span>Orders</span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./forms.html">
                      <i className="bi bi-ui-checks"></i>
                      <span>Forms</span>
                      <span className="badge bg-success rounded-pill ms-auto">
                        New
                      </span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a
                      className="nav-link"
                      href="#"
                      data-bs-toggle="collapse"
                      data-bs-target="#elementsSubmenu"
                      aria-expanded="false"
                    >
                      <i className="bi bi-puzzle"></i>
                      <span>Elements</span>
                      <span className="badge bg-primary rounded-pill ms-2 me-2">
                        New
                      </span>
                      <i className="bi bi-chevron-down ms-auto"></i>
                    </a>
                    <div className="collapse" id="elementsSubmenu">
                      <ul className="nav nav-submenu">
                        <li className="nav-item">
                          <a className="nav-link" href="./elements.html">
                            <i className="bi bi-grid"></i>
                            <span>Overview</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a
                            className="nav-link"
                            href="./elements-buttons.html"
                          >
                            <i className="bi bi-square"></i>
                            <span>Buttons</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./elements-alerts.html">
                            <i className="bi bi-exclamation-triangle"></i>
                            <span>Alerts</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./elements-badges.html">
                            <i className="bi bi-award"></i>
                            <span>Badges</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./elements-cards.html">
                            <i className="bi bi-card-text"></i>
                            <span>Cards</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./elements-modals.html">
                            <i className="bi bi-window"></i>
                            <span>Modals</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./elements-forms.html">
                            <i className="bi bi-ui-checks"></i>
                            <span>Forms</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./elements-tables.html">
                            <i className="bi bi-table"></i>
                            <span>Tables</span>
                          </a>
                        </li>
                      </ul>
                    </div>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./reports.html">
                      <i className="bi bi-file-earmark-text"></i>
                      <span>Reports</span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./messages.html">
                      <i className="bi bi-chat-dots"></i>
                      <span>Messages</span>
                      <span className="badge bg-danger rounded-pill ms-auto">
                        3
                      </span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./calendar.html">
                      <i className="bi bi-calendar-event"></i>
                      <span>Calendar</span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./files.html">
                      <i className="bi bi-folder2-open"></i>
                      <span>Files</span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a
                      className="nav-link"
                      href="#"
                      data-bs-toggle="collapse"
                      data-bs-target="#pagesSubmenu"
                      aria-expanded="false"
                      aria-controls="pagesSubmenu"
                    >
                      <i className="bi bi-file-earmark"></i>
                      <span>Pages</span>
                      <i className="bi bi-chevron-down ms-auto"></i>
                    </a>
                    <div className="collapse" id="pagesSubmenu">
                      <ul className="nav nav-submenu">
                        <li className="nav-item">
                          <a className="nav-link" href="./login.html">
                            <i className="bi bi-box-arrow-in-right"></i>
                            <span>Sign in</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./register.html">
                            <i className="bi bi-person-plus"></i>
                            <span>Create account</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./forgot-password.html">
                            <i className="bi bi-envelope"></i>
                            <span>Forgot password</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./reset-password.html">
                            <i className="bi bi-key"></i>
                            <span>Reset password</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./two-factor.html">
                            <i className="bi bi-shield-lock"></i>
                            <span>Two-step verification</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./lock-screen.html">
                            <i className="bi bi-lock"></i>
                            <span>Lock screen</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./404.html">
                            <i className="bi bi-exclamation-circle"></i>
                            <span>404 not found</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./500.html">
                            <i className="bi bi-exclamation-triangle"></i>
                            <span>500 server error</span>
                          </a>
                        </li>
                        <li className="nav-item">
                          <a className="nav-link" href="./maintenance.html">
                            <i className="bi bi-tools"></i>
                            <span>Maintenance</span>
                          </a>
                        </li>
                      </ul>
                    </div>
                  </li>
                  <li className="nav-item mt-3">
                    <small className="text-muted px-3 text-uppercase fw-bold">
                      Admin
                    </small>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./settings.html">
                      <i className="bi bi-gear"></i>
                      <span>Settings</span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./security.html">
                      <i className="bi bi-shield-check"></i>
                      <span>Security</span>
                    </a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="./help.html">
                      <i className="bi bi-question-circle"></i>
                      <span>Help & Support</span>
                    </a>
                  </li>
                </ul>
              </nav>
            </div>
          </aside>

          {/* Sidebar Backdrop (mobile overlay) */}
          <div className="sidebar-backdrop" aria-hidden="true"></div>
          {/* Main Content */}
          <main id="main-content" className="admin-main">
            <div className="container-fluid p-4 p-lg-4">
              {/* Page Header */}
              <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3 mb-4">
                <div>
                  <h1 className="h3 mb-0">Dashboard</h1>
                  <p className="text-muted mb-0">
                    Last 30 days &middot; updated 5 minutes ago
                  </p>
                </div>
                <div className="d-flex gap-2 flex-shrink-0">
                  <button
                    type="button"
                    className="btn btn-primary"
                    data-bs-toggle="modal"
                    data-bs-target="#newItemModal"
                    aria-label="New Item"
                  >
                    <i className="bi bi-plus-lg me-2" aria-hidden="true"></i>
                    <span className="d-none d-sm-inline">New Item</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    data-bs-toggle="tooltip"
                    title="Refresh data"
                  >
                    <i className="bi bi-arrow-clockwise icon-hover"></i>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary d-none d-sm-inline-block"
                    data-bs-toggle="tooltip"
                    title="Export data"
                  >
                    <i className="bi bi-download icon-hover"></i>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary d-none d-sm-inline-block"
                    data-bs-toggle="tooltip"
                    title="Settings"
                  >
                    <i className="bi bi-gear icon-hover"></i>
                  </button>
                </div>
              </div>

              {/* Stats Cards with Alpine.js */}
              <div className="row g-3 g-lg-4 mb-4">
                <div
                  className="col-sm-6 col-xl-3"
                  data="statsCounter(12426, 5)"
                >
                  <div className="card stats-card">
                    <div className="card-body">
                      <div className="d-flex align-items-center">
                        <div className="flex-shrink-0">
                          <div className="stats-icon bg-primary bg-opacity-10 text-primary">
                            <i className="bi bi-people"></i>
                          </div>
                        </div>
                        <div className="flex-grow-1 ms-3">
                          <p className="h6 mb-0 text-muted">Total Users</p>
                          <div
                            className="h3 mb-0"
                            aria-live="polite"
                            data-stat-value
                          >
                            <span text="value.toLocaleString()">12,426</span>
                          </div>
                          <small className="text-success-emphasis">
                            <i className="bi bi-arrow-up"></i> +12.5%
                          </small>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-sm-6 col-xl-3">
                  <div className="card stats-card">
                    <div className="card-body">
                      <div className="d-flex align-items-center">
                        <div className="flex-shrink-0">
                          <div className="stats-icon bg-success bg-opacity-10 text-success">
                            <i className="bi bi-graph-up"></i>
                          </div>
                        </div>
                        <div className="flex-grow-1 ms-3">
                          <p className="h6 mb-0 text-muted">Revenue</p>
                          <h3 className="mb-0">$54,320</h3>
                          <small className="text-success-emphasis">
                            <i className="bi bi-arrow-up"></i> +8.2%
                          </small>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-sm-6 col-xl-3">
                  <div className="card stats-card">
                    <div className="card-body">
                      <div className="d-flex align-items-center">
                        <div className="flex-shrink-0">
                          <div className="stats-icon bg-warning bg-opacity-10 text-warning">
                            <i className="bi bi-bag-check"></i>
                          </div>
                        </div>
                        <div className="flex-grow-1 ms-3">
                          <p className="h6 mb-0 text-muted">Orders</p>
                          <h3 className="mb-0">1,852</h3>
                          <small className="text-danger-emphasis">
                            <i className="bi bi-arrow-down"></i> -2.1%
                          </small>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-sm-6 col-xl-3">
                  <div className="card stats-card">
                    <div className="card-body">
                      <div className="d-flex align-items-center">
                        <div className="flex-shrink-0">
                          <div className="stats-icon bg-info bg-opacity-10 text-info">
                            <i className="bi bi-clock-history"></i>
                          </div>
                        </div>
                        <div className="flex-grow-1 ms-3">
                          <p className="h6 mb-0 text-muted">Avg. Response</p>
                          <h3 className="mb-0">2.3s</h3>
                          <small className="text-success-emphasis">
                            <i className="bi bi-arrow-up"></i> +5.4%
                          </small>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Chart Section */}
              <div className="row g-4 mb-4">
                <div className="col-lg-8">
                  <div className="card">
                    <div className="card-header d-flex justify-content-between align-items-center">
                      <h2 className="h5 card-title mb-0">Revenue Overview</h2>
                      <div className="btn-group btn-group-sm" role="group">
                        <button
                          type="button"
                          className="btn btn-outline-primary active"
                          data-chart-period="7d"
                        >
                          7D
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          data-chart-period="30d"
                        >
                          30D
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          data-chart-period="90d"
                        >
                          90D
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          data-chart-period="1y"
                        >
                          1Y
                        </button>
                      </div>
                    </div>
                    <div className="card-body">
                      <div
                        id="revenueChart"
                        style={{ minHeight: "320px" }}
                      ></div>
                    </div>
                  </div>
                </div>

                <div className="col-lg-4">
                  {/* card-fill-row makes this panel take its height from the chart
                             beside it instead of from its own content, so the two columns
                             stay level and the feed scrolls past the fold. */}
                  <div className="card card-fill-row">
                    <div className="card-header">
                      <h2 className="h5 card-title mb-0">Recent Activity</h2>
                    </div>
                    <div className="card-body">
                      <div className="activity-feed">
                        <div className="activity-item">
                          <div className="activity-icon">
                            <i className="bi bi-person-plus"></i>
                          </div>
                          <div className="activity-content">
                            <p className="mb-1">New user registered</p>
                            <small className="text-muted">
                              Priya Raman &middot; Engineering &middot; 2
                              minutes ago
                            </small>
                          </div>
                        </div>
                        <div className="activity-item">
                          <div className="activity-icon">
                            <i className="bi bi-bag-check"></i>
                          </div>
                          <div className="activity-content">
                            <p className="mb-1">Order #1234 completed</p>
                            <small className="text-muted">
                              Shipped to Rotterdam, NL &middot; 5 minutes ago
                            </small>
                          </div>
                        </div>
                        <div className="activity-item">
                          <div className="activity-icon">
                            <i className="bi bi-box-arrow-in-right"></i>
                          </div>
                          <div className="activity-content">
                            <p className="mb-1">Sign-in from a new device</p>
                            <small className="text-muted">
                              Jane Smith &middot; Chrome on macOS &middot; 12
                              minutes ago
                            </small>
                          </div>
                        </div>
                        <div className="activity-item">
                          <div className="activity-icon">
                            <i className="bi bi-file-earmark-text"></i>
                          </div>
                          <div className="activity-content">
                            <p className="mb-1">
                              Monthly revenue report exported
                            </p>
                            <small className="text-muted">
                              CSV &middot; 4,812 rows &middot; 24 minutes ago
                            </small>
                          </div>
                        </div>
                        <div className="activity-item">
                          <div className="activity-icon">
                            <i className="bi bi-currency-dollar"></i>
                          </div>
                          <div className="activity-content">
                            <p className="mb-1">Payment of $2,480 received</p>
                            <small className="text-muted">
                              Invoice INV-2098 settled &middot; 40 minutes ago
                            </small>
                          </div>
                        </div>
                        <div className="activity-item">
                          <div className="activity-icon">
                            <i className="bi bi-exclamation-triangle"></i>
                          </div>
                          <div className="activity-content">
                            <p className="mb-1">Server maintenance scheduled</p>
                            <small className="text-muted">
                              Sunday 02:00&ndash;02:30 UTC &middot; 1 hour ago
                            </small>
                          </div>
                        </div>
                        <div className="activity-item">
                          <div className="activity-icon">
                            <i className="bi bi-box"></i>
                          </div>
                          <div className="activity-content">
                            <p className="mb-1">
                              &ldquo;Aurora Headset&rdquo; back in stock
                            </p>
                            <small className="text-muted">
                              120 units received &middot; 2 hours ago
                            </small>
                          </div>
                        </div>
                        <div className="activity-item">
                          <div className="activity-icon">
                            <i className="bi bi-shield-check"></i>
                          </div>
                          <div className="activity-content">
                            <p className="mb-1">
                              Two-factor enabled on 3 accounts
                            </p>
                            <small className="text-muted">
                              Enforced for the Admin role &middot; 3 hours ago
                            </small>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Additional Charts Row */}
              <div className="row g-4 mb-4">
                <div className="col-lg-6">
                  <div className="card">
                    <div className="card-header">
                      <h2 className="h5 card-title mb-0">
                        User Growth (Last 7 Days)
                      </h2>
                    </div>
                    <div className="card-body">
                      <div
                        id="userGrowthChart"
                        style={{ minHeight: "280px" }}
                      ></div>
                    </div>
                  </div>
                </div>

                <div className="col-lg-6">
                  <div className="card">
                    <div className="card-header">
                      <h2 className="h5 card-title mb-0">
                        Order Status Distribution
                      </h2>
                    </div>
                    <div className="card-body">
                      <div
                        id="orderStatusChart"
                        style={{ minHeight: "280px" }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* New Widgets Row */}
              <div className="row g-4 mb-4">
                {/* Recent Orders */}
                <div className="col-lg-8">
                  <div className="card">
                    <div className="card-header">
                      <h2 className="h5 card-title mb-0">Recent Orders</h2>
                    </div>
                    <div className="card-body">
                      <div className="table-responsive">
                        <table className="table table-hover mb-0">
                          <thead className="table-light">
                            <tr>
                              <th>Order ID</th>
                              <th>Customer</th>
                              <th>Amount</th>
                              <th>Status</th>
                              <th>Date</th>
                            </tr>
                          </thead>
                          <tbody id="recent-orders-table">
                            {/* Orders will be injected here by dashboard.js */}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Storage Status */}
                <div className="col-lg-4">
                  <div className="card">
                    <div className="card-header">
                      <h2 className="h5 card-title mb-0">Storage Status</h2>
                    </div>
                    <div className="card-body">
                      <div id="storageStatusChart"></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sales by Location */}
              <div className="row g-4">
                <div className="col-12">
                  <div className="card">
                    <div className="card-header">
                      <h2 className="h5 card-title mb-0">Sales by Location</h2>
                    </div>
                    <div className="card-body">
                      <div
                        id="salesByLocationChart"
                        style={{ minHeight: "400px", width: "100%" }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </main>

          {/* Footer */}
          <footer className="admin-footer">
            <div className="container-fluid">
              <div className="row">
                <div className="col-md-6">
                  <p className="mb-0 text-muted">
                    © 2026 Modern Bootstrap Admin Template
                  </p>
                </div>
                <div className="col-md-6 text-md-end">
                  <p className="mb-0 text-muted">
                    Built with Bootstrap 5 by{" "}
                    <a
                      href="https://colorlib.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Colorlib
                    </a>{" "}
                    &bull; Distributed by{" "}
                    <a
                      href="https://themewagon.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      ThemeWagon
                    </a>
                  </p>
                </div>
              </div>
            </div>
          </footer>
        </div>{" "}
        {/* /.admin-wrapper */}
      </div>

      {/* Toast Container */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="position-fixed top-0 end-0 p-3"
        style={{ zIndex: "11" }}
      >
        <div id="toast-container"></div>
      </div>

      {/* Icon Demo Modal */}
      <div className="modal fade" id="iconDemoModal" tabIndex="-1">
        <div className="modal-dialog modal-lg">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">
                <i className="bi bi-palette me-2"></i>
                Icon System Demo
              </h5>
              <button
                type="button"
                className="btn-close"
                data-bs-dismiss="modal"
              ></button>
            </div>
            <div className="modal-body" data="iconDemo">
              <div className="row mb-4">
                <div className="col-12">
                  <h6 className="mb-1">
                    Bootstrap Icons{" "}
                    <span className="badge bg-primary">subset</span>
                  </h6>
                  <p className="text-muted small mb-0">
                    Icons are referenced by semantic name (
                    <code>dashboard</code>, <code>success</code>) and resolved
                    to Bootstrap Icons classes by the icon manager. Only the
                    icons actually used are compiled into the CSS subset.
                  </p>
                </div>
              </div>

              <div className="row g-3">
                <div className="col-md-3 text-center">
                  <div className="p-3 border rounded">
                    <i className="bi bi-speedometer2 icon-xl text-primary mb-2"></i>
                    <br />
                    <small>Dashboard</small>
                  </div>
                </div>
                <div className="col-md-3 text-center">
                  <div className="p-3 border rounded">
                    <i className="bi bi-people icon-xl text-success mb-2"></i>
                    <br />
                    <small>Users</small>
                  </div>
                </div>
                <div className="col-md-3 text-center">
                  <div className="p-3 border rounded">
                    <i className="bi bi-graph-up icon-xl text-info mb-2"></i>
                    <br />
                    <small>Analytics</small>
                  </div>
                </div>
                <div className="col-md-3 text-center">
                  <div className="p-3 border rounded">
                    <i className="bi bi-gear icon-xl text-warning mb-2"></i>
                    <br />
                    <small>Settings</small>
                  </div>
                </div>
              </div>

              <h6 className="mt-4">Icon Animations</h6>
              <div className="row g-3">
                <div className="col-md-3 text-center">
                  <i className="bi bi-arrow-clockwise icon-xl icon-spin text-primary"></i>
                  <br />
                  <small>Spin</small>
                </div>
                <div className="col-md-3 text-center">
                  <i className="bi bi-heart icon-xl icon-pulse text-danger"></i>
                  <br />
                  <small>Pulse</small>
                </div>
                <div className="col-md-3 text-center">
                  <i className="bi bi-star icon-xl icon-hover text-warning"></i>
                  <br />
                  <small>Hover Effect</small>
                </div>
                <div className="col-md-3 text-center">
                  <i className="bi bi-check-circle icon-xl text-success"></i>
                  <br />
                  <small>Static</small>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                data-bs-dismiss="modal"
              >
                <i className="bi bi-x me-2"></i>Close
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Scripts */}
      {/* New Item Modal */}
      <div
        className="modal fade"
        id="newItemModal"
        tabIndex="-1"
        aria-labelledby="newItemModalLabel"
        aria-hidden="true"
      >
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header border-0 pb-0">
              <h5 className="modal-title" id="newItemModalLabel">
                <i className="bi bi-plus-circle text-primary me-2"></i>
                Quick Add
              </h5>
              <button
                type="button"
                className="btn-close"
                data-bs-dismiss="modal"
                aria-label="Close"
              ></button>
            </div>
            <div className="modal-body" data="quickAddForm()">
              <p className="text-muted small mb-4">
                Create a new item quickly from the dashboard.
              </p>

              {/* Item Type Selection */}
              <div className="mb-4">
                <label className="form-label fw-semibold">
                  What would you like to add?
                </label>
                <div className="btn-group w-100" role="group">
                  <button
                    type="button"
                    className={`btn btn-outline-primary btn-sm ${
                      itemType === "task" ? "active" : ""
                    }`}
                    onClick={() => setItemType("task")}
                  >
                    <i className="bi bi-check2-square"></i> Task
                  </button>

                  <button
                    type="button"
                    className={`btn btn-outline-success btn-sm ${
                      itemType === "note" ? "active" : ""
                    }`}
                    onClick={() => setItemType("note")}
                  >
                    <i className="bi bi-sticky"></i> Note
                  </button>

                  <button
                    type="button"
                    className={`btn btn-outline-info btn-sm ${
                      itemType === "event" ? "active" : ""
                    }`}
                    onClick={() => setItemType("event")}
                  >
                    <i className="bi bi-calendar-event"></i> Event
                  </button>

                  <button
                    type="button"
                    className={`btn btn-outline-warning btn-sm ${
                      itemType === "reminder" ? "active" : ""
                    }`}
                    onClick={() => setItemType("reminder")}
                  >
                    <i className="bi bi-bell"></i> Reminder
                  </button>
                </div>
              </div>

              {/* Title */}
              <div className="mb-3">
                <label htmlFor="itemTitle" className="form-label fw-semibold">
                  Title
                </label>
                <input
                  type="text"
                  className="form-control"
                  id="itemTitle"
                  model="title"
                  placeholder="Enter a title..."
                  autoFocus
                />
              </div>

              {/* Description */}
              <div className="mb-3">
                <label
                  htmlFor="itemDescription"
                  className="form-label fw-semibold"
                >
                  Description
                </label>
                <textarea
                  className="form-control"
                  id="itemDescription"
                  rows="3"
                  model="description"
                  placeholder="Add some details..."
                ></textarea>
              </div>

              {/* Priority (shown for tasks) */}
              <div className="mb-3" hidden={itemType !== "task"}>
                <label className="form-label fw-semibold d-block">
                  Priority
                </label>
                <div
                  className="btn-group"
                  role="group"
                  aria-label="Priority selection"
                >
                  <input
                    type="radio"
                    className="btn-check"
                    name="priorityRadio"
                    id="priorityLow"
                    value="low"
                    model="priority"
                    autoComplete="off"
                  />
                  <label
                    className="btn btn-outline-success btn-sm"
                    htmlFor="priorityLow"
                  >
                    <i className="bi bi-flag"></i> Low
                  </label>
                  <input
                    type="radio"
                    className="btn-check"
                    name="priorityRadio"
                    id="priorityMedium"
                    value="medium"
                    model="priority"
                    autoComplete="off"
                  />
                  <label
                    className="btn btn-outline-warning btn-sm"
                    htmlFor="priorityMedium"
                  >
                    <i className="bi bi-flag-fill"></i> Medium
                  </label>
                  <input
                    type="radio"
                    className="btn-check"
                    name="priorityRadio"
                    id="priorityHigh"
                    value="high"
                    model="priority"
                    autoComplete="off"
                  />
                  <label
                    className="btn btn-outline-danger btn-sm"
                    htmlFor="priorityHigh"
                  >
                    <i className="bi bi-flag-fill"></i> High
                  </label>
                </div>
              </div>

              {/* Date (shown for events/reminders) */}
              <div
                className="mb-3"
                hidden={itemType !== "event" && itemType !== "reminder"}
              >
                <label htmlFor="itemDate" className="form-label fw-semibold">
                  Date & Time
                </label>
                <input
                  type="datetime-local"
                  className="form-control"
                  id="itemDate"
                  model="dateTime"
                />
              </div>

              {/* Assign to (shown for tasks) */}
              <div className="mb-3" hidden={itemType !== "task"}>
                <label htmlFor="assignTo" className="form-label fw-semibold">
                  Assign to
                </label>
                <select className="form-select" id="assignTo" model="assignee">
                  <option value="">Select team member...</option>
                  <option value="john">John Doe</option>
                  <option value="jane">Jane Smith</option>
                  <option value="mike">Mike Johnson</option>
                  <option value="sarah">Sarah Williams</option>
                </select>
              </div>
            </div>
            <div className="modal-footer border-0 pt-0">
              <button
                type="button"
                className="btn btn-light"
                data-bs-dismiss="modal"
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                data-bs-dismiss="modal"
              >
                <i className="bi bi-check-lg me-1"></i> Create Item
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default DashboardSPV;
