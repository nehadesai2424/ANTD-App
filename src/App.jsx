// App.jsx
import React, { useEffect, useMemo, useState } from "react";
import {
  Layout,
  Form,
  Input,
  Select,
  DatePicker,
  Button,
  Card,
  Row,
  Col,
  Table,
  Space,
  Modal,
  Popconfirm,
  message,
  Switch,
  Tooltip,
  Typography,
  Tag,
} from "antd";
import {
  UserOutlined,
  MailOutlined,
  PhoneOutlined,
  SaveOutlined,
  ReloadOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  PlusOutlined,
  DashboardOutlined,
  BulbOutlined,
} from "@ant-design/icons";
import axios from "axios";
import dayjs from "dayjs";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as ReTooltip,
  CartesianGrid,
} from "recharts";

const { Header, Content } = Layout;
const { Option } = Select;
const { Title, Text } = Typography;

// === CONFIG ===
// If you want this UI to connect to a REST backend, set USE_API = true
// and update API_BASE. API is expected to support:
// GET  /users         -> returns array of users
// POST /users         -> create user, returns created user
// PUT  /users/:id     -> update user, returns updated user
// DELETE /users/:id   -> delete
const USE_API = false;
const API_BASE = "http://localhost:4000/api";

const emptyUser = {
  id: null,
  name: "",
  email: "",
  phone: "",
  gender: null,
  dob: null, // ISO string
  createdAt: null,
};

function App() {
  const [form] = Form.useForm();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  // Table controls
  const [searchText, setSearchText] = useState("");
  const [genderFilter, setGenderFilter] = useState(null);
  const [dateRange, setDateRange] = useState([null, null]); // [from, to]

  // UI
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState("manage"); // manage | dashboard

  // Pagination / sorting can be controlled by antd table itself
  // Backend integration: axios
  const api = useMemo(() => {
    const inst = axios.create({
      baseURL: API_BASE,
      headers: { "Content-Type": "application/json" },
      timeout: 5000,
    });
    return inst;
  }, []);

  // --- Load initial data (from localStorage or API) ---
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        if (USE_API) {
          const res = await api.get("/users");
          setUsers(res.data || []);
        } else {
          // try localStorage else seed sample
          const raw = localStorage.getItem("demo_users");
          if (raw) {
            setUsers(JSON.parse(raw));
          } else {
            // seed sample 12 users across months for the chart
            const seed = Array.from({ length: 12 }, (_, i) => {
              const createdAt = dayjs()
                .subtract(11 - i, "month")
                .add(Math.floor(Math.random() * 20), "day")
                .toISOString();
              return {
                id: i + 1,
                name: `Demo User ${i + 1}`,
                email: `demo${i + 1}@example.com`,
                phone: `9876500${(i + 1).toString().padStart(3, "0")}`,
                gender: i % 2 === 0 ? "male" : "female",
                dob: dayjs().subtract(20 + i, "year").toISOString(),
                createdAt,
              };
            });
            setUsers(seed);
            localStorage.setItem("demo_users", JSON.stringify(seed));
          }
        }
      } catch (err) {
        message.error("Failed to load users");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [api]);

  useEffect(() => {
    // persist to localStorage when users change (only when not using API)
    if (!USE_API) {
      localStorage.setItem("demo_users", JSON.stringify(users));
    }
  }, [users]);

  // --- Helper: next id for local mode ---
  const nextId = () => {
    const max = users.reduce((m, u) => (u.id > m ? u.id : m), 0);
    return max + 1;
  };

  // --- CRUD handlers ---
  const openAdd = () => {
    setEditingUser(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const openEdit = (record) => {
    setEditingUser(record);
    form.setFieldsValue({
      ...record,
      dob: record.dob ? dayjs(record.dob) : null,
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    setLoading(true);
    try {
      if (USE_API) {
        await api.delete(`/users/${id}`);
        const next = users.filter((u) => u.id !== id);
        setUsers(next);
      } else {
        const next = users.filter((u) => u.id !== id);
        setUsers(next);
      }
      message.success("User deleted");
    } catch (err) {
      message.error("Delete failed");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (values) => {
    // values: {name, email, phone, gender, dob}
    setLoading(true);
    try {
      const payload = {
        ...values,
        dob: values.dob ? values.dob.toISOString() : null,
      };

      if (editingUser) {
        // update
        if (USE_API) {
          const res = await api.put(`/users/${editingUser.id}`, payload);
          setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? res.data : u)));
          message.success("User updated");
        } else {
          const updated = {
            ...editingUser,
            ...payload,
          };
          setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? updated : u)));
          message.success("User updated (local)");
        }
      } else {
        // create
        const createdAt = new Date().toISOString();
        if (USE_API) {
          const res = await api.post("/users", { ...payload, createdAt });
          setUsers((prev) => [res.data, ...prev]);
          message.success("User created");
        } else {
          const newUser = {
            id: nextId(),
            ...payload,
            createdAt,
          };
          setUsers((prev) => [newUser, ...prev]);
          message.success("User created (local)");
        }
      }

      setIsModalOpen(false);
      form.resetFields();
    } catch (err) {
      message.error("Save failed");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // --- Derived: filtered & searched data for table ---
  const filteredUsers = useMemo(() => {
    const lower = searchText.trim().toLowerCase();
    return users
      .filter((u) => {
        if (lower) {
          const name = (u.name || "").toLowerCase();
          const email = (u.email || "").toLowerCase();
          if (!name.includes(lower) && !email.includes(lower)) return false;
        }
        if (genderFilter) {
          if ((u.gender || "") !== genderFilter) return false;
        }
        if (dateRange[0] || dateRange[1]) {
          const created = u.createdAt ? dayjs(u.createdAt) : null;
          if (dateRange[0] && created && created.isBefore(dateRange[0], "day")) return false;
          if (dateRange[1] && created && created.isAfter(dateRange[1], "day")) return false;
        }
        return true;
      })
      .map((u) => ({
        ...u,
      }));
  }, [users, searchText, genderFilter, dateRange]);

  // --- Table columns ---
  const columns = [
    { title: "#", dataIndex: "id", key: "id", width: 60 },
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      sorter: (a, b) => (a.name || "").localeCompare(b.name || ""),
      render: (val) => <Text strong>{val}</Text>,
      ellipsis: true,
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
      sorter: (a, b) => (a.email || "").localeCompare(b.email || ""),
      ellipsis: true,
    },
    {
      title: "Phone",
      dataIndex: "phone",
      key: "phone",
    },
    {
      title: "Gender",
      dataIndex: "gender",
      key: "gender",
      filters: [
        { text: "Male", value: "male" },
        { text: "Female", value: "female" },
      ],
      onFilter: (value, record) => record.gender === value,
      render: (g) => (g ? <Tag color={g === "male" ? "blue" : "magenta"}>{g}</Tag> : "-"),
    },
    {
      title: "DOB",
      dataIndex: "dob",
      key: "dob",
      render: (d) => (d ? dayjs(d).format("YYYY-MM-DD") : "-"),
      sorter: (a, b) => {
        const A = a.dob ? dayjs(a.dob).valueOf() : 0;
        const B = b.dob ? dayjs(b.dob).valueOf() : 0;
        return A - B;
      },
    },
    {
      title: "Created",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (c) => (c ? dayjs(c).format("YYYY-MM-DD") : "-"),
      sorter: (a, b) => {
        const A = a.createdAt ? dayjs(a.createdAt).valueOf() : 0;
        const B = b.createdAt ? dayjs(b.createdAt).valueOf() : 0;
        return A - B;
      },
    },
    {
      title: "Actions",
      key: "actions",
      width: 150,
      render: (_, record) => (
        <Space>
          <Tooltip title="Edit">
            <Button
              onClick={() => openEdit(record)}
              type="primary"
              icon={<EditOutlined />}
              size="small"
            />
          </Tooltip>

          <Popconfirm
            title="Are you sure to delete this user?"
            onConfirm={() => handleDelete(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Tooltip title="Delete">
              <Button danger icon={<DeleteOutlined />} size="small" />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // --- Dashboard stats + chart data ---
  const totalUsers = users.length;
  const maleCount = users.filter((u) => u.gender === "male").length;
  const femaleCount = users.filter((u) => u.gender === "female").length;

  const chartData = useMemo(() => {
    // group users by month-year of createdAt (last 12 months)
    const map = new Map();
    const start = dayjs().startOf("month").subtract(11, "month");
    for (let i = 0; i < 12; i++) {
      const key = start.add(i, "month").format("YYYY-MM");
      map.set(key, 0);
    }
    users.forEach((u) => {
      if (u.createdAt) {
        const key = dayjs(u.createdAt).format("YYYY-MM");
        if (map.has(key)) map.set(key, map.get(key) + 1);
      }
    });
    const arr = Array.from(map.entries()).map(([k, v]) => ({
      month: dayjs(k + "-01").format("MMM YYYY"),
      users: v,
    }));
    return arr;
  }, [users]);

  // --- Styles for dark mode (simple) ---
  const layoutStyle = {
    minHeight: "100vh",
    padding: 16,
    background: darkMode ? "#121212" : "#f5f5f5",
  };
  const cardStyle = { background: darkMode ? "#1f2937" : "#fff" };
  const contentTextColor = { color: darkMode ? "#e5e7eb" : "inherit" };

  return (
    <Layout style={layoutStyle}>
      <Header style={{ background: darkMode ? "#111827" : "#fff", padding: 12 }}>
        <Row align="middle" justify="space-between">
          <Col>
            <Space>
              <Title level={4} style={{ margin: 0, color: darkMode ? "#e5e7eb" : "#000" }}>
                <UserOutlined /> User Management
              </Title>
              <Text type="secondary" style={{ marginLeft: 8, color: darkMode ? "#9ca3af" : "" }}>
                (CRUD + Search + Filter + Dashboard)
              </Text>
            </Space>
          </Col>

          <Col>
            <Space>
              <Button
                icon={<DashboardOutlined />}
                onClick={() => setActiveTab("dashboard")}
                type={activeTab === "dashboard" ? "primary" : "default"}
              >
                Dashboard
              </Button>
              <Button
                icon={<PlusOutlined />}
                onClick={() => {
                  setActiveTab("manage");
                  openAdd();
                }}
                type="default"
              >
                Add User
              </Button>

              <Space split={<Text style={{ color: darkMode ? "#6b7280" : "#aaa" }}>|</Text>}>
                <Text style={contentTextColor}>Dark</Text>
                <Switch checked={darkMode} onChange={(v) => setDarkMode(v)} />
                <Text style={contentTextColor}>Light</Text>
              </Space>
            </Space>
          </Col>
        </Row>
      </Header>

      <Content style={{ marginTop: 16 }}>
        <Row gutter={[16, 16]}>
            {/* Left: Quick form card + help */}
          <Col xs={24} lg={8}>
            <Card title="Quick Add" bordered={false} style={cardStyle}>
              <Form
                layout="vertical"
                onFinish={(vals) => {
                  // quick add directly without modal
                  const payload = {
                    ...vals,
                    dob: vals.dob ? vals.dob.toISOString() : null,
                    createdAt: new Date().toISOString(),
                  };
                  const newUser = { id: nextId(), ...payload };
                  setUsers((prev) => [newUser, ...prev]);
                  message.success("Quick user added");
                }}
              >
                <Form.Item name="name" label="Name" rules={[{ required: true }]}>
                  <Input prefix={<UserOutlined />} placeholder="Name" />
                </Form.Item>

                <Form.Item name="email" label="Email" rules={[{ type: "email" }]}>
                  <Input prefix={<MailOutlined />} placeholder="Email" />
                </Form.Item>

                <Form.Item name="phone" label="Phone">
                  <Input prefix={<PhoneOutlined />} placeholder="Phone" />
                </Form.Item>

                <Form.Item name="gender" label="Gender">
                  <Select placeholder="Select gender">
                    <Option value="male">Male</Option>
                    <Option value="female">Female</Option>
                  </Select>
                </Form.Item>

                <Form.Item name="dob" label="DOB">
                  <DatePicker style={{ width: "100%" }} />
                </Form.Item>

                <Form.Item>
                  <Space>
                    <Button htmlType="reset" icon={<ReloadOutlined />}>
                      Reset
                    </Button>
                    <Button type="primary" htmlType="submit" icon={<SaveOutlined />}>
                      Add
                    </Button>
                  </Space>
                </Form.Item>
              </Form>

              <Card type="inner" title="How to use" style={{ marginTop: 12 }}>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  <li style={contentTextColor}>Use Search to quickly find users.</li>
                  <li style={contentTextColor}>Click Edit to open modal and update details.</li>
                  <li style={contentTextColor}>Click Delete and confirm to remove a user.</li>
                  <li style={contentTextColor}>Toggle Dark / Light mode in the header.</li>
                </ul>
              </Card>
            </Card>
          </Col>
          {/* Right: Manage / Dashboard conditional */}
          <Col xs={24} lg={16}>
            {activeTab === "manage" ? (
              <Card title="Manage Users" bordered={false} style={cardStyle}>
                {/* Controls */}
                <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
                  <Col xs={24} md={10}>
                    <Input
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Search by name or email"
                      prefix={<SearchOutlined />}
                      allowClear
                    />
                  </Col>

                  <Col xs={24} md={6}>
                    <Select
                      placeholder="Filter gender"
                      value={genderFilter}
                      onChange={(v) => setGenderFilter(v)}
                      allowClear
                      style={{ width: "100%" }}
                    >
                      <Option value="male">Male</Option>
                      <Option value="female">Female</Option>
                    </Select>
                  </Col>

                  <Col xs={24} md={8}>
                    <DatePicker.RangePicker
                      style={{ width: "100%" }}
                      onChange={(vals) =>
                        setDateRange(
                          vals && vals.length === 2 ? [vals[0].startOf("day"), vals[1].endOf("day")] : [null, null]
                        )
                      }
                      allowClear
                    />
                  </Col>
                </Row>

                <Table
                  columns={columns}
                  dataSource={filteredUsers}
                  rowKey="id"
                  loading={loading}
                  bordered
                  pagination={{ pageSize: 6, showSizeChanger: true, pageSizeOptions: ["5", "6", "10", "20"] }}
                  scroll={{ x: true }}
                />
              </Card>
            ) : (
              <Card title="Dashboard" bordered={false} style={cardStyle}>
                <Row gutter={[16, 16]}>
                  <Col xs={24} md={8}>
                    <Card bordered={false} style={{ ...cardStyle }}>
                      <Text style={contentTextColor}>Total users</Text>
                      <Title style={{ margin: 0, color: darkMode ? "#e5e7eb" : undefined }}>{totalUsers}</Title>
                    </Card>
                  </Col>
                  <Col xs={24} md={8}>
                    <Card bordered={false} style={{ ...cardStyle }}>
                      <Text style={contentTextColor}>Male</Text>
                      <Title style={{ margin: 0, color: darkMode ? "#e5e7eb" : undefined }}>{maleCount}</Title>
                    </Card>
                  </Col>
                  <Col xs={24} md={8}>
                    <Card bordered={false} style={{ ...cardStyle }}>
                      <Text style={contentTextColor}>Female</Text>
                      <Title style={{ margin: 0, color: darkMode ? "#e5e7eb" : undefined }}>{femaleCount}</Title>
                    </Card>
                  </Col>

                  <Col xs={24} style={{ marginTop: 12 }}>
                    <Card title="New Users (last 12 months)" bordered={false} style={cardStyle}>
                      <div style={{ width: "100%", height: 260 }}>
                        <ResponsiveContainer>
                          <LineChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="month" />
                            <YAxis />
                            <ReTooltip />
                            <Line type="monotone" dataKey="users" stroke="#8884d8" strokeWidth={2} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </Card>
                  </Col>
                </Row>
              </Card>
            )}
          </Col>

        
        </Row>
      </Content>

      {/* Modal for Add / Edit */}
      <Modal
        open={isModalOpen}
        title={editingUser ? "Edit User" : "Add User"}
        onCancel={() => {
          setIsModalOpen(false);
          setEditingUser(null);
          form.resetFields();
        }}
        footer={null}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ ...emptyUser }}
          onFinish={(vals) => handleSave(vals)}
        >
          <Form.Item label="Name" name="name" rules={[{ required: true, message: "Please enter name" }]}>
            <Input placeholder="Name" prefix={<UserOutlined />} />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="Email"
                name="email"
                rules={[
                  { required: true, message: "Enter email" },
                  { type: "email", message: "Enter valid email" },
                ]}
              >
                <Input placeholder="email" prefix={<MailOutlined />} />
              </Form.Item>
            </Col>

            <Col span={12}>
              <Form.Item label="Phone" name="phone">
                <Input placeholder="phone" prefix={<PhoneOutlined />} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Gender" name="gender">
                <Select placeholder="Choose">
                  <Option value="male">Male</Option>
                  <Option value="female">Female</Option>
                </Select>
              </Form.Item>
            </Col>

            <Col span={12}>
              <Form.Item label="DOB" name="dob">
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item style={{ textAlign: "right" }}>
            <Space>
              <Button
                onClick={() => {
                  form.resetFields();
                }}
                icon={<ReloadOutlined />}
              >
                Reset
              </Button>
              <Button type="primary" htmlType="submit" icon={<SaveOutlined />}>
                {editingUser ? "Update" : "Save"}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </Layout>
  );
}

export default App;
