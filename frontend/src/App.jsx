import Kitchen from "./Kitchen.jsx";
import React, { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import SuperAdmin from "./SuperAdmin.jsx";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const money = n => `₹${Number(n).toFixed(0)}`;

function Customer() {
  const token = new URLSearchParams(location.search).get("table") || "demo-table-1";

  const [data, setData] = useState(null);
  const [cart, setCart] = useState({});
  const [name, setName] = useState("Guest");
  const [tip, setTip] = useState(0);
  const [message, setMessage] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [callingWaiter, setCallingWaiter] = useState(false);
const [waiterMessage, setWaiterMessage] = useState("");

  useEffect(() => {
    fetch(`${API}/menu/${token}`)
      .then(r => r.json())
      .then(setData)
      .catch(() => setMessage("Could not connect to the backend."));
  }, [token]);

  const items = data?.items || [];

  const total = useMemo(
    () => items.reduce(
      (s, x) => s + Number(x.price) * (cart[x.id] || 0),
      0
    ),
    [items, cart]
  );

  const selectedItems = items.filter(x => cart[x.id] > 0);

  const updateQuantity = (id, change) => {
    setCart(current => {
      const updated = { ...current };
      const newQuantity = (updated[id] || 0) + change;

      if (newQuantity <= 0) {
        delete updated[id];
      } else {
        updated[id] = newQuantity;
      }

      return updated;
    });
  };
  const callWaiter = async () => {
  setCallingWaiter(true);
  setWaiterMessage("");

  try {
    const response = await fetch(`${API}/waiter-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token })
    });

    const result = await response.json();

    if (response.ok) {
      setWaiterMessage("Waiter has been notified!");
    } else {
      setWaiterMessage(result.error || "Could not call waiter.");
    }
  } catch {
    setWaiterMessage("Could not connect to the backend.");
  } finally {
    setCallingWaiter(false);
  }
};

  const cancelOrder = () => {
    setCart({});
    setTip(0);
    setReviewing(false);
    setMessage("Order cancelled. Your cart has been cleared.");
  };

  const placeOrder = async () => {
    const chosen = selectedItems.map(x => ({
      id: x.id,
      quantity: cart[x.id]
    }));

    if (!chosen.length) {
      return setMessage("Add at least one item.");
    }

    setSubmitting(true);
    setMessage("");

    try {
      const response = await fetch(`${API}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          customerName: name,
          items: chosen,
          tip
        })
      });

      const result = await response.json();

      if (response.ok) {
        setMessage(`Order #${result.order.id} placed successfully!`);
        setCart({});
        setTip(0);
        setReviewing(false);
      } else {
        setMessage(result.error || "Order failed.");
      }
    } catch {
      setMessage("Could not connect to the backend.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!data) {
    return (
      <main className="wrap">
        <h1>TableTap</h1>
        <p>{message || "Loading menu..."}</p>
      </main>
    );
  }

  return (
    <main className="wrap">

      <header className="hero">
        <div className="brand">TableTap</div>
        <span className="pill">
          Table {data.table.table_number}
        </span>
        <h1>{data.table.restaurant_name}</h1>
        <p>Fresh food. Simple ordering.</p>
      </header>
            <section className="panel">
        <button
          className="primary"
          onClick={callWaiter}
          disabled={callingWaiter}
        >
          {callingWaiter ? "Calling..." : "🔔 Call Waiter"}
        </button>

        {waiterMessage && <p>{waiterMessage}</p>}
      </section>
      {!reviewing ? (
        <>
          <h2>Menu</h2>

          <section className="menu">
            {items.map(x => (
              <article className="item" key={x.id}>
                <div>
                  {x.image_url && (
                    <img
                      src={`${API.replace(/\/api\/?$/, "")}${x.image_url}`}
                      alt={x.name}
                      style={{
                        width: "100%",
                        maxWidth: "220px",
                        height: "150px",
                        objectFit: "cover",
                        borderRadius: "12px",
                        marginBottom: "10px"
                      }}
                    />
                  )}

                  <small>{x.category}</small>
                  <h3>{x.name}</h3>
                  <p>{x.description}</p>
                  <b>{money(x.price)}</b>
                </div>

                <button onClick={() => updateQuantity(x.id, 1)}>
                  Add +
                </button>

                {cart[x.id] > 0 && (
                  <p>Added: {cart[x.id]}</p>
                )}
              </article>
            ))}
          </section>

          <section className="panel">
            <h2>Your Cart</h2>

            <p>Items selected: {
              Object.values(cart).reduce((a, b) => a + b, 0)
            }</p>

            <h3>Subtotal: {money(total)}</h3>

            <button
              className="primary"
              disabled={total <= 0}
              onClick={() => {
                setReviewing(true);
                setMessage("");
              }}
            >
              Review Order
            </button>

            {message && <p className="notice">{message}</p>}
          </section>
        </>
      ) : (
        <section className="panel">
          <h2>Review Your Order</h2>

          {selectedItems.map(x => (
            <div
              key={x.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                padding: "12px 0",
                borderBottom: "1px solid #ddd"
              }}
            >
              <div>
                <b>{x.name}</b>
                <p>{money(x.price)} each</p>
                <b>Subtotal: {money(Number(x.price) * cart[x.id])}</b>
              </div>

              <div style={{
                display: "flex",
                alignItems: "center",
                gap: "10px"
              }}>
                <button onClick={() => updateQuantity(x.id, -1)}>
                  -
                </button>

                <b>{cart[x.id]}</b>

                <button onClick={() => updateQuantity(x.id, 1)}>
                  +
                </button>

                <button onClick={() => updateQuantity(x.id, -cart[x.id])}>
                  Remove
                </button>
              </div>
            </div>
          ))}

          <br />

          <label>
            Your name
            <input
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </label>

          <br />

          <label>
            Optional tip
            <select
              value={tip}
              onChange={e => setTip(Number(e.target.value))}
            >
              <option value="0">No tip</option>
              <option value="20">₹20</option>
              <option value="50">₹50</option>
              <option value="100">₹100</option>
            </select>
          </label>

          <h3>Subtotal: {money(total)}</h3>
          <h3>Tip: {money(tip)}</h3>
          <h2>Total: {money(total + tip)}</h2>

          <button
            className="primary"
            onClick={placeOrder}
            disabled={submitting || total <= 0}
          >
            {submitting ? "Submitting..." : "Confirm Order"}
          </button>

          <button
            onClick={() => setReviewing(false)}
            disabled={submitting}
            style={{ marginLeft: "10px" }}
          >
            Back to Menu
          </button>

          <button
            onClick={cancelOrder}
            disabled={submitting}
            style={{ marginLeft: "10px" }}
          >
            Cancel Order
          </button>

          {message && <p className="notice">{message}</p>}
        </section>
      )}

    </main>
  );
}

function Owner(){
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);

  const [orders, setOrders] = useState([]);
  const [waiterRequests, setWaiterRequests] = useState([]);
  const [tables, setTables] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [notice, setNotice] = useState("");

  const [editingItem, setEditingItem] = useState(null);
  const [uploadingId, setUploadingId] = useState(null);
  const [item, setItem] = useState({
    name: "",
    description: "",
    price: "",
    category: "Main"
  });
  const [billingOrders, setBillingOrders] = useState([]);
const [paymentMethod, setPaymentMethod] = useState("cash");
const [transactionReference, setTransactionReference] = useState({});
const [paymentLoading, setPaymentLoading] = useState(null);
  const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`
  });

  // LOGIN
  const login = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch(`${API}/owner/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        setNotice(data.error || "Login failed");
        return;
      }

      setToken(data.token);
      setUser(data.user);
      setNotice("");

    } catch {
      setNotice("Could not connect to backend.");
    }
  };

  // LOGOUT
  const logout = () => {
    setToken("");
    setUser(null);
    setOrders([]);
    setTables([]);
    setMenuItems([]);
    setEditingItem(null);
    setPassword("");
  };

  // LOAD DASHBOARD DATA
  const load = async () => {
    try {
      const [orderResponse, tableResponse, menuResponse] =
        await Promise.all([
          fetch(`${API}/owner/orders`, {
            headers: authHeaders()
          }),
          fetch(`${API}/tables`, {
            headers: authHeaders()
          }),
          fetch(`${API}/owner/menu`, {
            headers: authHeaders()
          })
        ]);

      const responses = [
        orderResponse,
        tableResponse,
        menuResponse
      ];

      if (responses.some(r => r.status === 401 || r.status === 403)) {
        logout();
        setNotice("Session expired or access denied. Please log in again.");
        return;
      }

      const [orderData, tableData, menuData] = await Promise.all(
        responses.map(r => r.json())
      );

      if (responses.some(r => !r.ok)) {
        throw new Error("Could not load dashboard data");
      }

      setOrders(Array.isArray(orderData) ? orderData : []);
      setTables(Array.isArray(tableData) ? tableData : []);
      setMenuItems(Array.isArray(menuData) ? menuData : []);

    } catch (error) {
      setNotice(error.message || "Dashboard loading failed");
    }
  };
    // LOAD WAITER REQUESTS
const loadWaiterRequests = async () => {
  try {
    const response = await fetch(`${API}/owner/waiter-requests`, {
      headers: authHeaders()
    });

    if (!response.ok) {
      throw new Error("Could not load waiter requests");
    }

    const data = await response.json();
    setWaiterRequests(Array.isArray(data) ? data : []);

  } catch (error) {
    console.error("Waiter requests:", error);
  }
};

// MARK REQUEST AS SERVED
const markWaiterServed = async (id) => {
  try {
    const response = await fetch(
      `${API}/owner/waiter-requests/${id}`,
      {
        method: "PATCH",
        headers: authHeaders()
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Could not update request");
    }

    await loadWaiterRequests();
    setNotice("Waiter request marked as served.");

  } catch (error) {
    setNotice(error.message);
  }
};
  // LOAD BILLING ORDERS
const loadBillingOrders = async () => {

  try {
    const response = await fetch(`${API}/owner/billing/orders`, {
      headers: authHeaders()
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Could not load billing orders");
    }

    setBillingOrders(Array.isArray(data) ? data : []);

  } catch (error) {
    setNotice(error.message || "Billing data loading failed");
  }
};
// RECORD PAYMENT
const recordPayment = async (order) => {
  if (!window.confirm(
    `Confirm payment of ${money(order.balance_due)} for Order #${order.id}?`
  )) {
    return;
  }

  try {
    setPaymentLoading(order.id);

    const response = await fetch(
      `${API}/owner/billing/${order.id}/pay`,
      {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          amount: order.balance_due,
          payment_method: paymentMethod,
          transaction_reference: transactionReference[order.id] || ""
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      setNotice(data.error || "Payment recording failed");
      return;
    }

    setNotice("Payment recorded successfully.");

    setTransactionReference(prev => ({
      ...prev,
      [order.id]: ""
    }));

    await loadBillingOrders();

  } catch {
    setNotice("Could not connect to backend.");
  } finally {
    setPaymentLoading(null);
  }
};
  useEffect(() => {
  if (token) {
    load();
    loadBillingOrders();
  }
}, [token]);
// AUTO-REFRESH WAITER REQUESTS EVERY 5 SECONDS
useEffect(() => {
  if (!token) {
    setWaiterRequests([]);
    return;
  }

  loadWaiterRequests();

  const interval = setInterval(() => {
    loadWaiterRequests();
  }, 5000);

  return () => clearInterval(interval);
}, [token]);

  // UPDATE ORDER STATUS
  const update = async (id, status) => {
    try {
      const response = await fetch(`${API}/owner/orders/${id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ status })
      });

      const data = await response.json();

      if (!response.ok) {
        setNotice(data.error || "Order update failed");
        return;
      }

      setNotice("Order status updated.");
      load();

    } catch {
      setNotice("Could not update order");
    }
  };

  // ADD MENU ITEM
  const addItem = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch(`${API}/owner/menu`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(item)
      });

      const data = await response.json();

      if (!response.ok) {
        setNotice(data.error || "Could not add item");
        return;
      }

      setItem({
        name: "",
        description: "",
        price: "",
        category: "Main"
      });

      setNotice("Menu item added successfully.");
      await load();

    } catch {
      setNotice("Could not connect to backend.");
    }
  };

  // START EDITING
  const startEdit = (menuItem) => {
    setEditingItem({
      id: menuItem.id,
      name: menuItem.name,
      description: menuItem.description || "",
      price: menuItem.price,
      category: menuItem.category || "Main"
    });
  };

  // SAVE EDITED ITEM
  const saveEdit = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch(
        `${API}/owner/menu/${editingItem.id}`,
        {
          method: "PATCH",
          headers: authHeaders(),
          body: JSON.stringify({
            name: editingItem.name,
            description: editingItem.description,
            price: editingItem.price,
            category: editingItem.category
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setNotice(data.error || "Could not update menu item");
        return;
      }

      setEditingItem(null);
      setNotice("Menu item updated successfully.");
      await load();

    } catch {
      setNotice("Could not connect to backend.");
    }
  };

  // DELETE MENU ITEM
  const deleteItem = async (id) => {
    if (!window.confirm("Are you sure you want to delete this menu item?")) {
      return;
    }

    try {
      const response = await fetch(`${API}/owner/menu/${id}`, {
        method: "DELETE",
        headers: authHeaders()
      });

      const data = await response.json();

      if (!response.ok) {
        setNotice(data.error || "Could not delete menu item");
        return;
      }

      setNotice("Menu item deleted successfully.");
      await load();

    } catch {
      setNotice("Could not connect to backend.");
    }
  };

  // TOGGLE AVAILABILITY
  const toggleAvailability = async (menuItem) => {
    try {
      const response = await fetch(
        `${API}/owner/menu/${menuItem.id}/availability`,
        {
          method: "PATCH",
          headers: authHeaders(),
          body: JSON.stringify({
            available: !menuItem.available
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setNotice(data.error || "Could not update availability");
        return;
      }

      setNotice(
        menuItem.available
          ? "Item marked unavailable."
          : "Item marked available."
      );

      await load();

    } catch {
      setNotice("Could not connect to backend.");
    }
  };

  // LOGIN SCREEN
  if (!token) {
    return (
      <main className="wrap narrow">
        <h1>TableTap Owner</h1>

        <section className="panel">
          <form onSubmit={login}>
            <label>
              Email address
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </label>

            <label>
              Password
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </label>

            <button className="primary" type="submit">
              Login
            </button>
          </form>

          {notice && <p className="notice">{notice}</p>}
        </section>
      </main>
    );
  }
  // UPLOAD MENU ITEM IMAGE
  const uploadImage = async (e, id) => {
    const file = e.target.files[0];

    if (!file) return;

    const formData = new FormData();
    formData.append("image", file);

    try {
      setUploadingId(id);

      const response = await fetch(
        `${API}/owner/menu/${id}/image`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`
          },
          body: formData
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setNotice(data.error || "Image upload failed");
        return;
      }

      setNotice("Food image uploaded successfully.");
      await load();

    } catch {
      setNotice("Could not upload image.");
    } finally {
      setUploadingId(null);
      e.target.value = "";
    }
  };
  // OWNER DASHBOARD
  return(
    <main className="wrap">

      <header className="hero">
        <div className="brand">TableTap Owner</div>

        <h1>{user?.restaurantName}</h1>

        <p>Welcome, {user?.name}</p>

        <button onClick={load}>Refresh dashboard</button>
        <button onClick={logout}>Logout</button>
      </header>

      {/* TABLE QR CODES */}
      <section className="panel">
        <h2>Table QR codes</h2>

        <div className="qrs">
          {tables.map(t => (
            <div className="qr" key={t.qr_token}>
              <QRCodeSVG
                value={`${location.origin}/?table=${t.qr_token}`}
                size={110}
              />

              <b>Table {t.table_number}</b>

              <a
                href={`/?table=${t.qr_token}`}
                target="_blank"
                rel="noreferrer"
              >
                Open menu
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* ORDERS */}
      <section className="panel">
        <h2>Orders</h2>

        {orders.length === 0 ? (
          <p>No orders yet.</p>
        ) : (
          orders.map(o => (
            <article className="order" key={o.id}>
              <b>
                Order #{o.id} · Table {o.table_number}
              </b>

              <p>
                {o.customer_name} · {money(o.total)} + tip {money(o.tip)}
              </p>

              <p>
                {(o.items || [])
                  .map(x => `${x.name} × ${x.quantity}`)
                  .join(", ")}
              </p>

              <select
                value={o.status}
                onChange={e => update(o.id, e.target.value)}
              >
                {["placed", "accepted", "preparing", "ready", "served"].map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </article>
          ))
        )}
      </section>
            {/* WAITER REQUESTS */}
      <section className="panel">
        <h2>
          🔔 Waiter Requests (
          {waiterRequests.filter(r => r.status === "pending").length}
          )
        </h2>

        {waiterRequests.length === 0 ? (
          <p>No waiter requests yet.</p>
        ) : (
          waiterRequests.map(request => (
            <article className="order" key={request.id}>
              <b>Table {request.table_number}</b>

              <p>
                Requested at:{" "}
                {new Date(request.created_at).toLocaleString()}
              </p>

              <p>
                Status: <strong>{request.status}</strong>
              </p>

              {request.status === "pending" && (
                <button
                  className="primary"
                  onClick={() => markWaiterServed(request.id)}
                >
                  Mark as Served
                </button>
              )}
            </article>
          ))
        )}
      </section>
            {/* BILLING */}
      <section className="panel">
        <h2>Billing & Payments</h2>

        <button onClick={loadBillingOrders}>
          Refresh Billing
        </button>

        <label>
          Payment Method
          <select
            value={paymentMethod}
            onChange={e => setPaymentMethod(e.target.value)}
          >
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="debit_card">Debit Card</option>
            <option value="credit_card">Credit Card</option>
            <option value="other">Other</option>
          </select>
        </label>

        {billingOrders.length === 0 ? (
          <p>No billing orders found.</p>
        ) : (
          billingOrders.map(order => (
            <article className="order" key={order.id}>
              <h3>
                Order #{order.id} · Table {order.table_number}
              </h3>

              <p>Customer: {order.customer_name}</p>

              <p>Food Total: {money(order.total)}</p>

              <p>Tip: {money(order.tip)}</p>

              <p>
                <b>Total Payable: {money(order.total_payable)}</b>
              </p>

              <p>Amount Paid: {money(order.amount_paid)}</p>

              <p>
                <b>Balance Due: {money(order.balance_due)}</b>
              </p>

              <p>
                Payment Status:{" "}
                <b>
                  {order.payment_status === "paid"
                    ? "PAID"
                    : "UNPAID"}
                </b>
              </p>

              {order.payment_status !== "paid" && (
                <>
                  {paymentMethod === "upi" && (
                    <label>
                      UPI Transaction Reference (Optional)
                      <input
                        type="text"
                        value={transactionReference[order.id] || ""}
                        onChange={e =>
                          setTransactionReference(prev => ({
                            ...prev,
                            [order.id]: e.target.value
                          }))
                        }
                        placeholder="Enter UPI reference"
                      />
                    </label>
                  )}

                  <button
                    className="primary"
                    disabled={paymentLoading === order.id}
                    onClick={() => recordPayment(order)}
                  >
                    {paymentLoading === order.id
                      ? "Recording..."
                      : `Record Payment ${money(order.balance_due)}`}
                  </button>
                </>
              )}
            </article>
          ))
        )}
      </section>
      {/* ADD MENU ITEM */}
      <section className="panel">
        <h2>Add menu item</h2>

        <form onSubmit={addItem}>
          <label>
            Name
            <input
              required
              value={item.name}
              onChange={e =>
                setItem({ ...item, name: e.target.value })
              }
            />
          </label>

          <label>
            Description
            <input
              value={item.description}
              onChange={e =>
                setItem({ ...item, description: e.target.value })
              }
            />
          </label>

          <label>
            Price
            <input
              required
              type="number"
              min="1"
              value={item.price}
              onChange={e =>
                setItem({ ...item, price: e.target.value })
              }
            />
          </label>

          <label>
            Category
            <input
              value={item.category}
              onChange={e =>
                setItem({ ...item, category: e.target.value })
              }
            />
          </label>

          <button className="primary" type="submit">
            Add item
          </button>
        </form>
      </section>

      {/* MENU MANAGEMENT */}
      <section className="panel">
        <h2>Menu Management</h2>

        <p>Total menu items: {menuItems.length}</p>

        {menuItems.length === 0 ? (
          <p>No menu items added yet.</p>
        ) : (
          menuItems.map(menuItem => (
            <article className="order" key={menuItem.id}>

              {editingItem?.id === menuItem.id ? (

                <form onSubmit={saveEdit}>
                  <h3>Edit Menu Item</h3>

                  <label>
                    Name
                    <input
                      required
                      value={editingItem.name}
                      onChange={e =>
                        setEditingItem({
                          ...editingItem,
                          name: e.target.value
                        })
                      }
                    />
                  </label>

                  <label>
                    Description
                    <input
                      value={editingItem.description}
                      onChange={e =>
                        setEditingItem({
                          ...editingItem,
                          description: e.target.value
                        })
                      }
                    />
                  </label>

                  <label>
                    Price
                    <input
                      required
                      type="number"
                      min="1"
                      value={editingItem.price}
                      onChange={e =>
                        setEditingItem({
                          ...editingItem,
                          price: e.target.value
                        })
                      }
                    />
                  </label>

                  <label>
                    Category
                    <input
                      required
                      value={editingItem.category}
                      onChange={e =>
                        setEditingItem({
                          ...editingItem,
                          category: e.target.value
                        })
                      }
                    />
                  </label>

                  <button className="primary" type="submit">
                    Save Changes
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                  >
                    Cancel
                  </button>
                </form>

              ) : (

                <>
                  {menuItem.image_url && (
                    <img
                      src={`${API.replace(/\/api\/?$/, "")}${menuItem.image_url}`}
                      alt={menuItem.name}
                      style={{
                        width: "180px",
                        height: "130px",
                        objectFit: "cover",
                        borderRadius: "12px",
                        display: "block",
                        marginBottom: "12px"
                      }}
                    />
                  )}

                  <h3>{menuItem.name}</h3>

                  <label>
                    Food Image
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={e => uploadImage(e, menuItem.id)}
                    />
                  </label>

                  {uploadingId === menuItem.id && (
                    <p>Uploading image...</p>
                  )}

                  <p>{menuItem.description}</p>

                  <p>
                    <b>Price:</b> {money(menuItem.price)}
                  </p>

                  <p>
                    <b>Category:</b> {menuItem.category}
                  </p>

                  <p>
                    <b>Status:</b>{" "}
                    {menuItem.available ? "Available" : "Unavailable"}
                  </p>

                  <button onClick={() => startEdit(menuItem)}>
                    Edit
                  </button>

                  <button onClick={() => toggleAvailability(menuItem)}>
                    {menuItem.available
                      ? "Mark Unavailable"
                      : "Mark Available"}
                  </button>

                  <button onClick={() => deleteItem(menuItem.id)}>
                    Delete
                  </button>
                </>

              )}

            </article>
          ))
        )}
      </section>
      {notice && <p className="notice">{notice}</p>}
      </main>
  );
}
 export default function App(){
  if (location.pathname === "/super-admin") {
    return <SuperAdmin />;
  }

      if (location.pathname === "/owner") {
    return <Owner />;
  }

      if (location.pathname === "/kitchen") {
    return <Kitchen />;
  }

      return <Customer />;
}