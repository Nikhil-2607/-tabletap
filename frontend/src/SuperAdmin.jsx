import React, { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export default function SuperAdmin() {
  const [password, setPassword] = useState("");
  const [token, setToken] = useState(
    localStorage.getItem("tt_super_token") || ""
  );

  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");

  const [selected, setSelected] = useState(null);
  const [details, setDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [form, setForm] = useState({
    name: "",
    contact_name: "",
    email: "",
    phone: "",
    status: "pending"
  });
  const [ownerForm, setOwnerForm] = useState({
  name: "",
  email: "",
  password: ""
});

const [ownerLoading, setOwnerLoading] = useState(false);
const [ownerMessage, setOwnerMessage] = useState("");
  const request = async (path, options = {}) => {
    const r = await fetch(`${API}/super-admin${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers
      }
    });

    const d = await r.json();

    if (!r.ok) throw Error(d.error || "Request failed");

    return d;
  };

  const load = async () => {
    try {
      setRows(await request("/restaurants"));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    if (token) load();
  }, [token]);

  const login = async (e) => {
    e.preventDefault();

    try {
      const r = await fetch(`${API}/super-admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });

      const d = await r.json();

      if (!r.ok) throw Error(d.error);

      localStorage.setItem("tt_super_token", d.token);
      setToken(d.token);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  };

  const logout = () => {
    localStorage.removeItem("tt_super_token");
    setToken("");
    setSelected(null);
    setDetails(null);
  };

  const add = async (e) => {
    e.preventDefault();

    try {
      await request("/restaurants", {
        method: "POST",
        body: JSON.stringify(form)
      });

      setForm({
        name: "",
        contact_name: "",
        email: "",
        phone: "",
        status: "pending"
      });

      load();
    } catch (e) {
      setError(e.message);
    }
  };
  const createOwner = async (e) => {
  e.preventDefault();

  if (!selected?.id) return;

  setOwnerLoading(true);
  setOwnerMessage("");

  try {
    const result = await request(
      `/restaurants/${selected.id}/owner`,
      {
        method: "POST",
        body: JSON.stringify(ownerForm)
      }
    );

    setOwnerMessage(
      `Owner account created successfully: ${result.owner.email}`
    );

    setOwnerForm({
      name: "",
      email: "",
      password: ""
    });

  } catch (e) {
    setOwnerMessage(e.message);
  } finally {
    setOwnerLoading(false);
  }
};
  const change = async (id, status) => {
    try {
      await request(`/restaurants/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });

      load();

      if (selected?.id === id) {
        setSelected({ ...selected, status });
      }
    } catch (e) {
      setError(e.message);
    }
  };

  // LOAD RESTAURANT DETAILS AND TABLES
  const viewDetails = async (restaurant) => {
    setSelected(restaurant);
    setDetails(null);
    setLoadingDetails(true);
    setError("");

    try {
      const result = await request(
        `/restaurants/${restaurant.id}/details`
      );

      setDetails(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingDetails(false);
    }
  };

  // CUSTOMER MENU URL
  const getMenuUrl = (qrToken) => {
    return `${window.location.origin}/?table=${encodeURIComponent(qrToken)}`;
  };

  // DOWNLOAD QR CODE
  const downloadQR = (table) => {
    const svg = document.getElementById(`qr-${table.id}`);

    if (!svg) {
      setError("QR code not found");
      return;
    }

    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svg);

    const blob = new Blob(
      [source],
      { type: "image/svg+xml;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `table-${table.table_number}-qr.svg`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  if (!token) {
    return (
      <main className="wrap narrow">
        <header className="hero">
          <div className="brand">TABLETAP · PLATFORM</div>
          <h1>Super Admin</h1>
          <p>Private platform management</p>
        </header>

        <section className="panel">
          <form onSubmit={login}>
            <label>
              Super Admin password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>

            <button className="primary">Sign in</button>
          </form>

          {error && <p className="notice">{error}</p>}
        </section>
      </main>
    );
  }

  const active = rows.filter(x => x.status === "active").length;
  const pending = rows.filter(x => x.status === "pending").length;
  const suspended = rows.filter(x => x.status === "suspended").length;

  return (
    <main className="wrap">

      <header className="hero">
        <div className="brand">TABLETAP · PLATFORM</div>
        <h1>Super Admin</h1>
        <p>Manage restaurant access across TableTap.</p>

        <button onClick={logout}>Log out</button>
      </header>

      {/* STATISTICS */}

      <section className="stats">

        <div className="panel">
          <small>Total</small>
          <h2>{rows.length}</h2>
        </div>

        <div className="panel">
          <small>Active</small>
          <h2>{active}</h2>
        </div>

        <div className="panel">
          <small>Pending</small>
          <h2>{pending}</h2>
        </div>

        <div className="panel">
          <small>Suspended</small>
          <h2>{suspended}</h2>
        </div>

      </section>

      {/* ADD RESTAURANT */}

      <section className="panel">

        <h2>Add restaurant</h2>

        <form onSubmit={add} className="admin-form">

          <label>
            Restaurant name
            <input
              required
              value={form.name}
              onChange={e => setForm({
                ...form,
                name: e.target.value
              })}
            />
          </label>

          <label>
            Contact person
            <input
              value={form.contact_name}
              onChange={e => setForm({
                ...form,
                contact_name: e.target.value
              })}
            />
          </label>

          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={e => setForm({
                ...form,
                email: e.target.value
              })}
            />
          </label>

          <label>
            Phone
            <input
              value={form.phone}
              onChange={e => setForm({
                ...form,
                phone: e.target.value
              })}
            />
          </label>

          <label>
            Initial status
            <select
              value={form.status}
              onChange={e => setForm({
                ...form,
                status: e.target.value
              })}
            >
              <option value="pending">Pending approval</option>
              <option value="active">Active</option>
            </select>
          </label>

          <button className="primary">
            Create restaurant
          </button>

        </form>

      </section>

      {/* RESTAURANT LIST */}

      <section className="panel">

        <div className="row-head">
          <h2>Restaurants</h2>
          <button onClick={load}>Refresh</button>
        </div>

        {error && <p className="notice">{error}</p>}

        <div className="table-scroll">

          <table>

            <thead>
              <tr>
                <th>Restaurant</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Orders</th>
                <th>Access</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>

              {rows.map(r => (

                <tr key={r.id}>

                  <td>
                    <b>{r.name}</b>
                    <small>{r.slug}</small>
                  </td>

                  <td>
                    {r.contact_name || "—"}
                    <small>{r.email || r.phone || ""}</small>
                  </td>

                  <td>
                    <span className={`status ${r.status}`}>
                      {r.status}
                    </span>
                  </td>

                  <td>{r.order_count}</td>

                  <td>
                    <select
                      value={r.status}
                      onChange={e => change(r.id, e.target.value)}
                    >
                      <option value="pending">Pending</option>
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </td>

                  <td>
                    <button onClick={() => viewDetails(r)}>
                      View Details
                    </button>
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {rows.length === 0 && (
          <p>No restaurants registered yet.</p>
        )}

      </section>

      {/* RESTAURANT DETAILS */}

      {selected && (

        <section className="panel">

          <div className="row-head">

            <h2>Restaurant Details</h2>

            <button onClick={() => {
              setSelected(null);
              setDetails(null);
            }}>
              Close
            </button>

          </div>

          {loadingDetails && <p>Loading restaurant details...</p>}

          {details && (

            <>

              <h3>{details.restaurant.name}</h3>

              <p>
                <b>Restaurant Slug:</b> {details.restaurant.slug}
              </p>

              <p>
                <b>Contact:</b> {details.restaurant.contact_name || "—"}
              </p>

              <p>
                <b>Email:</b> {details.restaurant.email || "—"}
              </p>

              <p>
                <b>Phone:</b> {details.restaurant.phone || "—"}
              </p>

              <p>
  <b>Status:</b> {details.restaurant.status}
</p>

<hr />

<h3>Create Owner Account</h3>
<p>
  Create separate login credentials for this restaurant.
  The owner can use these credentials for both Owner and Kitchen dashboards.
</p>

<form onSubmit={createOwner} className="admin-form">
  <label>
    Owner Name
    <input
      required
      value={ownerForm.name}
      onChange={e =>
        setOwnerForm({ ...ownerForm, name: e.target.value })
      }
    />
  </label>

  <label>
    Owner Email
    <input
      type="email"
      required
      value={ownerForm.email}
      onChange={e =>
        setOwnerForm({ ...ownerForm, email: e.target.value })
      }
    />
  </label>

  <label>
    Temporary Password
    <input
      type="password"
      minLength={8}
      required
      value={ownerForm.password}
      onChange={e =>
        setOwnerForm({ ...ownerForm, password: e.target.value })
      }
    />
  </label>

  <button className="primary" disabled={ownerLoading}>
    {ownerLoading ? "Creating..." : "Create Owner Account"}
  </button>
</form>

{ownerMessage && (
  <p className="notice">{ownerMessage}</p>
)}

<hr />

              <h3>Table QR Management</h3>

              <p>
                Each QR code opens the customer menu for its
                corresponding table.
              </p>

              <div className="qrs">

                {details.tables.map(table => (

                  <div className="qr" key={table.id}>

                    <QRCodeSVG
                      id={`qr-${table.id}`}
                      value={getMenuUrl(table.qr_token)}
                      size={150}
                      level="H"
                    />

                    <h4>Table {table.table_number}</h4>

                    <small>{table.qr_token}</small>

                    <button
                      onClick={() => downloadQR(table)}
                    >
                      Download QR
                    </button>

                    <a
                      href={getMenuUrl(table.qr_token)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open Customer Menu
                    </a>

                  </div>

                ))}

              </div>

              {details.tables.length === 0 && (
                <p>No tables registered for this restaurant.</p>
              )}

            </>

          )}

        </section>

      )}

      <p className="fineprint">
        Internal MVP tool. Production authentication and
        restaurant-specific authorization are still required.
      </p>

    </main>
  );
}