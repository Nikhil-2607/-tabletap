import React, { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export default function Kitchen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function login(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${API}/owner/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Login failed");

      setToken(data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadOrders() {
    if (!token) return;

    try {
      const res = await fetch(`${API}/owner/orders`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Could not load orders");

      setOrders(Array.isArray(data) ? data : data.orders || []);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateStatus(orderId, status) {
    try {
      const res = await fetch(`${API}/owner/orders/${orderId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Status update failed");

      await loadOrders();
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    if (!token) return;

    loadOrders();

    const interval = setInterval(loadOrders, 5000);

    return () => clearInterval(interval);
  }, [token]);

  if (!token) {
    return (
      <div className="wrap narrow">
        <div className="hero">
          <div className="brand">TABLETAP</div>
          <h1>Kitchen Login</h1>
          <p>Sign in to manage restaurant orders.</p>
        </div>

        <div className="panel">
          <form onSubmit={login}>
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </label>

            <button className="primary" disabled={loading}>
              {loading ? "Logging in..." : "Login to Kitchen"}
            </button>
          </form>

          {error && <p style={{ color: "red" }}>{error}</p>}
        </div>
      </div>
    );
  }

  const activeOrders = orders.filter(order => order.status !== "served");

  function getItems(items) {
    if (Array.isArray(items)) return items;

    try {
      return JSON.parse(items || "[]");
    } catch {
      return [];
    }
  }

  return (
    <div className="kitchen-wrap">
      <div className="kitchen-header">
        <h1>🍳 Kitchen Display System</h1>
        <p>Manage incoming restaurant orders.</p>
        <button onClick={() => setToken("")}>Logout</button>
      </div>

      <div className="kitchen-stats">
        <div className="kitchen-stat">
          <span>Active Orders</span>
          <h2>{activeOrders.length}</h2>
        </div>

        <div className="kitchen-stat">
          <span>New Orders</span>
          <h2>{orders.filter(o => o.status === "pending").length}</h2>
        </div>

        <div className="kitchen-stat">
          <span>Preparing</span>
          <h2>{orders.filter(o => o.status === "preparing").length}</h2>
        </div>

        <div className="kitchen-stat">
          <span>Ready</span>
          <h2>{orders.filter(o => o.status === "ready").length}</h2>
        </div>
      </div>

      {error && <p style={{ color: "red" }}>{error}</p>}

      <h2>Kitchen Orders</h2>

      {activeOrders.length === 0 ? (
        <div className="panel">
          No active orders right now.
        </div>
      ) : (
        <div className="kitchen-orders">
          {activeOrders.map(order => (
            <div
              className={`kitchen-order ${order.status}`}
              key={order.id}
            >
              <h3>Order #{order.id}</h3>

              <p><strong>Table:</strong> {order.table_number ?? "N/A"}</p>
              <p><strong>Customer:</strong> {order.customer_name || "Guest"}</p>
              <p className="kitchen-time">
                {new Date(order.created_at).toLocaleString()}
              </p>

              <div className="kitchen-order-items">
                <strong>Items</strong>

                {getItems(order.items).map((item, index) => (
                  <p key={index}>
                    {item.name} × {item.quantity || item.qty || 1}
                  </p>
                ))}
              </div>

              <p>
                <strong>Status:</strong> {order.status}
              </p>

              <div className="kitchen-actions">
                {order.status === "pending" && (
                  <button
                    onClick={() => updateStatus(order.id, "accepted")}
                  >
                    Accept
                  </button>
                )}

                {order.status === "accepted" && (
                  <button
                    onClick={() => updateStatus(order.id, "preparing")}
                  >
                    Start Preparing
                  </button>
                )}

                {order.status === "preparing" && (
                  <button
                    onClick={() => updateStatus(order.id, "ready")}
                  >
                    Mark Ready
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}