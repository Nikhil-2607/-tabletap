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
  const [activeCategory, setActiveCategory] = useState("All");

  useEffect(() => {
    fetch(`${API}/menu/${token}`)
      .then(r => r.json())
      .then(setData)
      .catch(() => setMessage("Could not connect to the backend."));
  }, [token]);

  const items = data?.items || [];

  const categories = [
    "All",
    ...new Set(items.map(x => x.category).filter(Boolean))
  ];

  const filteredItems = activeCategory === "All"
    ? items
    : items.filter(x => x.category === activeCategory);

  const total = useMemo(
    () => items.reduce(
      (s, x) => s + Number(x.price) * (cart[x.id] || 0),
      0
    ),
    [items, cart]
  );

  const selectedItems = items.filter(x => cart[x.id] > 0);

  const itemCount = Object.values(cart).reduce((a, b) => a + b, 0);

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
        setWaiterMessage("Your request has been received. A team member will assist you shortly.");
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
    setMessage("Your cart has been cleared.");
  };

  const placeOrder = async () => {
    const chosen = selectedItems.map(x => ({
      id: x.id,
      quantity: cart[x.id]
    }));

    if (!chosen.length) {
      return setMessage("Please add at least one item.");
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
      <main className="wrap customer-page customer-loading">
        <div className="brand">TABLETAP</div>
        <h1>Preparing your experience</h1>
        <p>{message || "Please wait while we prepare the menu..."}</p>
      </main>
    );
  }

  return (
    <main className="wrap customer-page">

      <div className="customer-topbar">
        <div className="brand">TABLETAP</div>
        <div className="table-label">
          TABLE {data.table.table_number}
        </div>
      </div>

      {!reviewing ? (
        <>
          <header className="luxury-hero">
            <div className="hero-content">
              <span className="eyebrow">A TASTE OF EXCELLENCE</span>

              <h1>{data.table.restaurant_name}</h1>

              <p>
                Discover exceptional flavours, thoughtfully prepared
                and served just for you.
              </p>

              <div className="hero-divider" />

              <span className="hero-caption">
                YOUR TABLE. YOUR EXPERIENCE.
              </span>
            </div>
          </header>

          <section className="welcome-section">
            <div>
              <span className="eyebrow">WELCOME</span>
              <h2>A delightful experience begins here.</h2>
              <p>
                Explore our menu and discover something special.
              </p>
            </div>

            <div className="service-card">
              <div className="service-icon">✦</div>
              <div>
                <h3>Need assistance?</h3>
                <p>Our team is always happy to help.</p>
                <button
                  className="waiter-button"
                  onClick={callWaiter}
                  disabled={callingWaiter}
                >
                  {callingWaiter ? "PLEASE WAIT..." : "CALL A TEAM MEMBER →"}
                </button>
              </div>
            </div>

            {waiterMessage && (
              <p className="service-message">{waiterMessage}</p>
            )}
          </section>

          <section className="menu-section">
            <div className="menu-heading">
              <div>
                <span className="eyebrow">CULINARY SELECTION</span>
                <h2>Explore Our Menu</h2>
                <p>Freshly prepared. Carefully selected.</p>
              </div>

              <span className="menu-count">
                {items.length} ITEMS
              </span>
            </div>

            <div className="category-navigation">
              {categories.map(category => (
                <button
                  key={category}
                  className={
                    activeCategory === category
                      ? "category-button active"
                      : "category-button"
                  }
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>

            <section className="luxury-menu-grid">
              {filteredItems.map(x => (
                <article className="luxury-food-card" key={x.id}>
                  <div className="food-image-wrap">
                    {x.image_url ? (
                      <img
                        src={`${API.replace(/\/api\/?$/, "")}${x.image_url}`}
                        alt={x.name}
                        className="food-image"
                      />
                    ) : (
                      <div className="food-image-placeholder">
                        <span>TABLETAP</span>
                        <small>IMAGE NOT AVAILABLE</small>
                      </div>
                    )}

                    {cart[x.id] > 0 && (
                      <span className="food-quantity">
                        {cart[x.id]} IN CART
                      </span>
                    )}
                  </div>

                  <div className="food-details">
                    <span className="food-category">
                      {x.category || "CHEF'S SELECTION"}
                    </span>

                    <h3>{x.name}</h3>

                    <p>
                      {x.description || "Prepared with care using selected ingredients."}
                    </p>

                    <div className="food-card-footer">
                      <strong>{money(x.price)}</strong>

                      {cart[x.id] > 0 ? (
                        <div className="quantity-control">
                          <button onClick={() => updateQuantity(x.id, -1)}>
                            −
                          </button>
                          <span>{cart[x.id]}</span>
                          <button onClick={() => updateQuantity(x.id, 1)}>
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          className="add-button"
                          onClick={() => updateQuantity(x.id, 1)}
                        >
                          ADD +
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </section>

            {filteredItems.length === 0 && (
              <p className="empty-menu">
                No items available in this category.
              </p>
            )}
          </section>

          <footer className="customer-footer">
            <div className="brand">TABLETAP</div>
            <p>Thoughtfully designed dining, made effortless.</p>
          </footer>

          {itemCount > 0 && (
            <div className="floating-cart">
              <div>
                <strong>{itemCount} ITEM{itemCount !== 1 ? "S" : ""} SELECTED</strong>
                <span>{money(total)}</span>
              </div>

              <button
                onClick={() => {
                  setReviewing(true);
                  setMessage("");
                }}
              >
                REVIEW ORDER →
              </button>
            </div>
          )}

          {message && <p className="customer-notice">{message}</p>}
        </>
      ) : (
        <section className="checkout-section">
          <button
            className="back-button"
            onClick={() => setReviewing(false)}
          >
            ← BACK TO MENU
          </button>

          <div className="checkout-heading">
            <span className="eyebrow">ALMOST THERE</span>
            <h1>Your Order</h1>
            <p>Review your selection before confirming.</p>
          </div>

          <div className="checkout-layout">
            <div className="checkout-items">
              <h2>Selected Items</h2>

              {selectedItems.map(x => (
                <div className="checkout-item" key={x.id}>
                  <div>
                    <h3>{x.name}</h3>
                    <p>{money(x.price)} each</p>
                    <strong>
                      {money(Number(x.price) * cart[x.id])}
                    </strong>
                  </div>

                  <div className="quantity-control">
                    <button onClick={() => updateQuantity(x.id, -1)}>
                      −
                    </button>
                    <span>{cart[x.id]}</span>
                    <button onClick={() => updateQuantity(x.id, 1)}>
                      +
                    </button>
                  </div>
                </div>
              ))}

              <button
                className="clear-cart-button"
                onClick={cancelOrder}
                disabled={submitting}
              >
                CANCEL THIS ORDER
              </button>
            </div>

            <div className="checkout-summary">
              <span className="eyebrow">ORDER SUMMARY</span>
              <h2>Almost yours.</h2>

              <label>
                Your name
                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Enter your name"
                />
              </label>

              <label>
                Add a tip (optional)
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

              <div className="summary-line">
                <span>Subtotal</span>
                <strong>{money(total)}</strong>
              </div>

              <div className="summary-line">
                <span>Tip</span>
                <strong>{money(tip)}</strong>
              </div>

              <div className="summary-total">
                <span>Total Amount</span>
                <strong>{money(total + tip)}</strong>
              </div>

              <button
                className="confirm-order-button"
                onClick={placeOrder}
                disabled={submitting || total <= 0}
              >
                {submitting ? "PROCESSING..." : "CONFIRM ORDER →"}
              </button>

              <p className="checkout-note">
                Your order will be sent directly to the restaurant.
              </p>

              {message && (
                <p className="customer-notice">{message}</p>
              )}
            </div>
          </div>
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
    <main className="wrap customer-page">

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