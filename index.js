require('dotenv').config()
const express = require('express')
const connectionDB = require('./src/config/connectDB.js')
const cors = require('cors')
const JWT = require('jsonwebtoken')
const helmet = require('helmet')
const QRCode = require('qrcode')
const User = require('./src/models/user.js')
const app = express()
//securety
app.use(cors())
app.use(helmet())


const PORT = process.env.PORT || 3000;
connectionDB();
app.use(express.json());

app.get('/', (req, res) => {
    res.status(200).json({
        health: 'live'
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
    // الرابط اللي الـ QR هيحتويه
    const url = `https://al-ra3i-scouts.bonto.run/attendance.html?id=${user._id}`;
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

app.post('/app/register', async (req, res) => {
  try {
    const { name, email, phone, avatar, role } = req.body;
    // // Check required fields
    if (!name || !email || !phone) {
      return res.status(400).json({
        message: "name, email and phone are required",
      });
    }
    const existingEmail = await User.findOne({ email });

    if (existingEmail) {
      return res.status(409).json({
        message: "Email already exists",
      });
    }

    // Create user
    const user = await User.create({
      ...req.body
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
  
      if (password !== user.password) {
        return res.status(400).json({
          message: "email or password wrong",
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

app.listen(PORT, '0.0.0.0', () => {
            console.log(`Server listening on port ${PORT}`);
        });


