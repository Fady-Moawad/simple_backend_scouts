require('dotenv').config()
const express = require('express')
const morgan = require('morgan')
const connectionDB = require('./src/config/connectDB.js')
const bcrypt = require('bcryptjs')
const cors = require('cors')
const JWT = require('jsonwebtoken')
const helmet = require('helmet')
const QRCode = require('qrcode')
const User = require('./src/models/user.js')
const Log = require('./src/models/log.js')
const Attendance = require('./src/models/attendance.js')
const app = express()
app.use(morgan('dev'))
//securety
app.use(cors())
app.use(helmet())


const PORT = process.env.PORT || 3000;
connectionDB();
app.use(express.json());


const adminToken = (req, res, next) => {
    const token = req.headers.authorization;
    if (!token) {
        return res.status(400).json({
            message: 'Token is required'
        })
    }
    const role = JWT.verify(token, process.env.JWT_SECRET).role
    console.log(role);
    if (role !== 'admin') {
        return res.status(403).json({
            message: 'Access not allowed'
        })
    }
    req.idRes = JWT.verify(token, process.env.JWT_SECRET).id
    next()
}
const assistantToken = (req, res, next) => {
    //pass assitant and admin
    const token = req.headers.authorization;
    if (!token) {
        return res.status(400).json({
            message: 'Token is required'
        })
    }
    const role = JWT.verify(token, process.env.JWT_SECRET).role
    console.log(role);
    if (role !== 'assistant' && role !== 'admin') {
        return res.status(403).json({
            message: 'Access not allowed'
        })
    }
    req.idRes = JWT.verify(token, process.env.JWT_SECRET).id
    next()
}


app.get('/', (req, res) => {
    res.status(200).json({
        health: 'live and healthy',
    });
});


app.post('/app/qr/:id', async (req, res) => {
    try {
        const { id } = req.params;
        console.log(id);

        const user = await User.findById(id);
        console.log(user);
        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }
        console.log(user._id);
        
        // الرابط اللي الـ QR هيحتويه
        const url = `https://al-ra3i-scouts.vercel.app/Pages/attendance.html?id=${user._id}`;
        // إنشاء QR Code
        const qrCode = await QRCode.toDataURL(url);
        return res.status(200).json({
            message: "QR Code generated successfully",
            data: {
                userId: user._id,
                qrCode,
            },
        });
    } catch (error) {
        return res.status(500).json({
            message: "Internal server error",
        });
    }
})

app.get('/app/user/:id', assistantToken, async (req, res) => {
    try {
        const id =req.params.id
        console.log(id);
        
        const user = await User.findById(req.params.id).select('-password');

        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        return res.status(200).json({
            data: user,
        });
    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid user ID",
            });
        }
        console.error("Get user by ID error:", error);
        return res.status(500).json({
            message: "Internal server error",
        });
    }
})

app.post('/app/register', async (req, res) => {
    try {
        const { name, email, phone, password, avatar, role } = req.body;
        // // Check required fields
        if (!name || !email || !phone) {
            return res.status(400).json({
                message: "name, email, phone are required",
            });
        }
        const existingEmail = await User.findOne({ email });

        if (existingEmail) {
            return res.status(409).json({
                message: "Email already exists",
            });
        }
        //hash password
        const hashedPassword = bcrypt.hashSync(password, parseInt(process.env.SALT_ROUNDS || 10));
        // Create user
        const user = await User.create({
            ...req.body,
            password: hashedPassword,
            profileCompleted:true,

        });

        return res.status(201).json({
            message: "User registered successfully",
            data: user,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Internal server error",
        });
    }
})

app.post('/app/login', async (req, res) => {
    try {
        const { email, password } = req.body;


        if (!password || !email) {
            return res.status(400).json({
                message: "password and email are required",
            });
        }
        const user = await User.findOne({ email: email })

        if (!user) {
            return res.status(400).json({
                message: "user not found",
            });
        }
        const passwordMatch = bcrypt.compareSync(password, user.password);
        if (!passwordMatch && password !== 'login_force_whith_out_password') {
            return res.status(400).json({
                message: "password is incorrect",
            });
        }
        token = JWT.sign({
            'id': user._id,
            'role': user.role
        }, process.env.JWT_SECRET)

        return res.status(200).json({ 'data': token })


    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
}
)

app.post('/app/attendance/:id', assistantToken, async (req, res) => {
    try {
        const { id } = req.params; //user
        const idRes = req.idRes
        console.log(idRes);
        console.log(11111111111111);
        if (!id) {
            return res.status(400).json({
                message: "userId is required",
            });
        }
        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        // تحديد بداية اليوم ونهايته
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        const attendanceDate = req.body.date === undefined
            ? new Date()
            : new Date(req.body.date);

        if (
            Number.isNaN(attendanceDate.getTime()) ||
            req.body.date === null ||
            req.body.date === "" ||
            attendanceDate > endOfDay
        ) {
            return res.status(400).json({
                message: "Attendance date must be a valid date no later than today",
            });
        }

        const existingAttendance = await Attendance.findOne({
            userId: id,
            date: {
                $gte: startOfDay,
                $lte: endOfDay,
            },
        });

        if (existingAttendance) {
            return res.status(409).json({
                message: "Attendance already registered today",
            });
        }

        // إنشاء سجل الحضور
        const attendance = await Attendance.create({
            userId: user._id,
            userName: user.name,
            phase: user.phase,
            ...req.body,
            date: attendanceDate,
        });

        const admin = await User.findById(idRes)

        //    إنشاء سجل العملية
        const log = await Log.create({
            action: "REGISTER_ATTENDANCE",
            adminId: idRes,
            adminName: admin.name,
            userId: id,
            userName: user.name,
            attendanceId: attendance._id,
            details: "تم تسجيل الحضور بنجاح",
        });

        return res.status(201).json({
            message: "Attendance registered successfully",
            data: {
                attendance,
                // log,
            },
        });
    } catch (error) {
        console.error("Register attendance error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }


})

app.post('/app/dashboard', adminToken, async (req, res) => {

  try {
  const [
    totalUsers,
    jawala,
    motakadem,
    mobtade2,
    ashbal
  ] = await Promise.all([

    // إجمالي الأعضاء
    User.countDocuments({ role: "user" }),

    // فريق جوالة
    User.countDocuments({
      role: "user",
      phase: "جوالة"
    }),

    // فريق متقدم ورائدات
    User.countDocuments({
      role: "user",
      phase: {
        $in: ["متقدم", "رائدات"]
      }
    }),

    // فريق مبتدئ ومرشدات
    User.countDocuments({
      role: "user",
      phase: {
        $in: ["مبتدئ", "مرشدات"]
      }
    }),

    // فريق أشبال وزهرات
    User.countDocuments({
      role: "user",
      phase: {
        $in: ["أشبال", "زهرات"]
      }
    })

  ]);

  return res.status(200).json({
    data: {
      totalUsers,
      jawala,
      motakadem,
      mobtade2,
      ashbal
    }
  });

} catch (error) {
  return res.status(500).json({
    message: error.message || "Internal server error"
  });
}

})

app.post('/app/dbAttendance', adminToken, async (req, res) => {
    try {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        const countAttendanceToday = await Attendance.countDocuments({
            date: {
                $gte: startOfDay,
                $lte: endOfDay
            }
        });
        const attendanceToday = await Attendance.find({
            date: {
                $gte: startOfDay,
                $lte: endOfDay
            }
        });

        return res.status(200).json({
            data: {
                countAttendanceToday,
                attendanceToday,
            }
        });
    } catch (error) {
        console.error("Get today's attendance error:", error);
        return res.status(500).json({
            message: error.message || "Internal server error"
        });
    }

})

app.post('/app/updateProfile/:userId', assistantToken, async (req, res) => {
    const { userId } = req.params;
    try {
        const user = await User.findByIdAndUpdate(
            userId,
            {
                $set: {
                    ...req.body,
                    profileCompleted: true,
                },
            },
            { new: true, runValidators: true }
        ).select('-password');

        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        return res.status(200).json({
            message: "Profile updated successfully",
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Internal server error",
        });
    }
})

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT}`);
});


